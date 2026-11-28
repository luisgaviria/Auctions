package middleware

import (
	"backendAuction/config"
	"context"
	"net/http"
	"strings"

	"github.com/golang-jwt/jwt/v5"
)

type contextKey string

const userEmailContextKey contextKey = "sub"

// ContextWithUserEmail attaches an authenticated user's email to ctx.
func ContextWithUserEmail(ctx context.Context, email string) context.Context {
	return context.WithValue(ctx, userEmailContextKey, email)
}

// UserEmailFromContext extracts the authenticated user's email safely.
func UserEmailFromContext(ctx context.Context) (string, bool) {
	if email, ok := ctx.Value(userEmailContextKey).(string); ok && email != "" {
		return email, true
	}
	return "", false
}

func AuthMiddleware(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		secret, err := config.LookupJWTSecret()
		if err != nil {
			http.Error(w, "Server authentication misconfigured", http.StatusInternalServerError)
			return
		}

		// Get the Authorization header
		authHeader := r.Header.Get("Authorization")
		if authHeader == "" {
			http.Error(w, "Authorization header is required", http.StatusUnauthorized)
			return
		}

		// Check if the header starts with "Bearer "
		bearerToken := strings.SplitN(authHeader, " ", 2)
		if len(bearerToken) != 2 || bearerToken[0] != "Bearer" || strings.TrimSpace(bearerToken[1]) == "" {
			http.Error(w, "Invalid authorization header format", http.StatusUnauthorized)
			return
		}

		// Parse and validate the JWT token
		token, err := jwt.Parse(bearerToken[1], func(token *jwt.Token) (interface{}, error) {
			if _, ok := token.Method.(*jwt.SigningMethodHMAC); !ok {
				return nil, jwt.ErrSignatureInvalid
			}
			return []byte(secret), nil
		})

		if err != nil {
			http.Error(w, "Invalid token", http.StatusUnauthorized)
			return
		}

		if claims, ok := token.Claims.(jwt.MapClaims); ok && token.Valid {
			sub, ok := claims["sub"].(string)
			if !ok || strings.TrimSpace(sub) == "" {
				http.Error(w, "Invalid token claims", http.StatusUnauthorized)
				return
			}
			ctx := ContextWithUserEmail(r.Context(), sub)
			next.ServeHTTP(w, r.WithContext(ctx))
		} else {
			http.Error(w, "Invalid token claims", http.StatusUnauthorized)
			return
		}
	}
}
