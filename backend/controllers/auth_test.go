package controllers

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestAuthControllerRejectsInvalidJSON(t *testing.T) {
	controller := &AuthController{}
	for _, handler := range []struct {
		name string
		fn   http.HandlerFunc
	}{
		{name: "signup", fn: controller.SignUp},
		{name: "login", fn: controller.Login},
	} {
		t.Run(handler.name, func(t *testing.T) {
			response := httptest.NewRecorder()
			request := httptest.NewRequest(http.MethodPost, "/auth/"+handler.name, strings.NewReader("{"))
			handler.fn(response, request)
			if response.Code != http.StatusBadRequest || !strings.Contains(response.Body.String(), "Invalid request body") {
				t.Errorf("response = %d %q", response.Code, response.Body.String())
			}
		})
	}
}

func TestAuthControllerLogoutClearsCookie(t *testing.T) {
	req := httptest.NewRequest(http.MethodPost, "/auth/logout", nil)
	req.Header.Set("X-Forwarded-Proto", "https")
	response := httptest.NewRecorder()
	(&AuthController{}).Logout(response, req)
	if response.Code != http.StatusOK {
		t.Fatalf("Logout() status = %d", response.Code)
	}
	cookie := response.Result().Cookies()
	if len(cookie) != 1 || cookie[0].Name != "token" || cookie[0].MaxAge >= 0 || !cookie[0].HttpOnly || !cookie[0].Secure {
		t.Errorf("logout cookie = %+v", cookie)
	}
	var body map[string]string
	if err := json.Unmarshal(response.Body.Bytes(), &body); err != nil || body["message"] != "Successfully logged out" {
		t.Errorf("logout body = %q, err %v", response.Body.String(), err)
	}
}
