package controllers

import (
	"backendAuction/middleware"
	"backendAuction/services"
	"database/sql"
	"encoding/json"
	"net/http"
)

type FavoritesController struct {
	DB *sql.DB
}

func (c *FavoritesController) AddFavorite(w http.ResponseWriter, r *http.Request) {
	email, ok := middleware.UserEmailFromContext(r.Context())
	if !ok {
		writeJSONError(w, http.StatusUnauthorized, "Unauthorized")
		return
	}
	var req services.FavoriteRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "Invalid request format", http.StatusBadRequest)
		return
	}
	service := services.NewFavoritesService(c.DB)
	resp, status, err := service.AddFavorite(email, &req)
	if err != nil {
		w.WriteHeader(status)
		_, _ = w.Write([]byte(err.Error()))
		return
	}
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_, _ = w.Write(resp)
}

func (c *FavoritesController) RemoveFavorite(w http.ResponseWriter, r *http.Request) {
	email, ok := middleware.UserEmailFromContext(r.Context())
	if !ok {
		writeJSONError(w, http.StatusUnauthorized, "Unauthorized")
		return
	}
	var req services.FavoriteRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "Invalid request format", http.StatusBadRequest)
		return
	}
	service := services.NewFavoritesService(c.DB)
	resp, status, err := service.RemoveFavorite(email, &req)
	if err != nil {
		w.WriteHeader(status)
		_, _ = w.Write([]byte(err.Error()))
		return
	}
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_, _ = w.Write(resp)
}

func (c *FavoritesController) GetFavorites(w http.ResponseWriter, r *http.Request) {
	email, ok := middleware.UserEmailFromContext(r.Context())
	if !ok {
		writeJSONError(w, http.StatusUnauthorized, "Unauthorized")
		return
	}
	service := services.NewFavoritesService(c.DB)
	resp, status, err := service.GetFavorites(email)
	if err != nil {
		w.WriteHeader(status)
		_, _ = w.Write([]byte(err.Error()))
		return
	}
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_, _ = w.Write(resp)
}
