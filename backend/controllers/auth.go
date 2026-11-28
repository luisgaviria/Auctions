package controllers

import (
	"backendAuction/models"
	"backendAuction/services"
	"database/sql"
	"encoding/json"
	"net/http"
	"os"
	"strings"
)

type AuthController struct {
	DB *sql.DB
}

func isSecureRequest(req *http.Request) bool {
	return req.TLS != nil ||
		strings.EqualFold(req.Header.Get("X-Forwarded-Proto"), "https") ||
		strings.EqualFold(os.Getenv("ENV"), "PROD")
}

func writeJSONError(w http.ResponseWriter, status int, message string) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(map[string]string{"message": message})
}

func (c *AuthController) SignUp(w http.ResponseWriter, req *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	creds := &models.Credentials{}
	if err := json.NewDecoder(req.Body).Decode(creds); err != nil {
		writeJSONError(w, http.StatusBadRequest, "Invalid request body")
		return
	}
	service := services.NewAuthService(c.DB)
	resp, status, err := service.SignUp(creds)
	if err != nil {
		writeJSONError(w, status, "Unable to register user")
		return
	}
	w.WriteHeader(status)
	_, _ = w.Write(resp)
}

func (c *AuthController) Login(w http.ResponseWriter, req *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	creds := &models.Credentials{}
	if err := json.NewDecoder(req.Body).Decode(creds); err != nil {
		writeJSONError(w, http.StatusBadRequest, "Invalid request body")
		return
	}
	service := services.NewAuthService(c.DB)
	resp, status, err := service.Login(creds)
	if err != nil {
		msg := "Invalid email or password"
		if status >= http.StatusInternalServerError {
			msg = "Login failed"
		}
		writeJSONError(w, status, msg)
		return
	}
	// Set cookie if login successful
	if status == http.StatusOK {
		var loginResp services.LoginResponse
		if err := json.Unmarshal(resp, &loginResp); err == nil {
			http.SetCookie(w, &http.Cookie{
				Name:     "token",
				Value:    loginResp.JwtToken,
				MaxAge:   3600 * 24,
				HttpOnly: true,
				Secure:   isSecureRequest(req),
				SameSite: http.SameSiteStrictMode,
				Path:     "/",
			})
		}
	}
	w.WriteHeader(status)
	_, _ = w.Write(resp)
}

func (c *AuthController) Logout(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	http.SetCookie(w, &http.Cookie{
		Name:     "token",
		Value:    "",
		Path:     "/",
		MaxAge:   -1,
		HttpOnly: true,
		Secure:   isSecureRequest(r),
		SameSite: http.SameSiteStrictMode,
	})
	service := services.NewAuthService(c.DB)
	resp, status, _ := service.Logout()
	w.WriteHeader(status)
	_, _ = w.Write(resp)
}
