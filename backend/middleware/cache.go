package middleware

import (
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"net/http"
	"strings"
)

type cacheResponseWriter struct {
	http.ResponseWriter
	statusCode int
	buf        bytes.Buffer
}

func (cw *cacheResponseWriter) WriteHeader(code int) {
	cw.statusCode = code
}

func (cw *cacheResponseWriter) Write(p []byte) (int, error) {
	if cw.statusCode == 0 {
		cw.statusCode = http.StatusOK
	}
	return cw.buf.Write(p)
}

func isPrivateRequest(r *http.Request) bool {
	if r.Header.Get("Authorization") != "" {
		return true
	}
	return strings.HasPrefix(r.URL.Path, "/favorites") || strings.HasPrefix(r.URL.Path, "/auth")
}

func etagMatches(ifNoneMatch, etag string) bool {
	if ifNoneMatch == "" || etag == "" {
		return false
	}
	return strings.Trim(ifNoneMatch, `"`) == strings.Trim(etag, `"`)
}

func CacheMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet {
			next.ServeHTTP(w, r)
			return
		}

		if isPrivateRequest(r) {
			w.Header().Set("Cache-Control", "no-store")
			next.ServeHTTP(w, r)
			return
		}

		w.Header().Set("Cache-Control", "public, max-age=300")
		w.Header().Set("Vary", "Accept-Encoding")

		ifNoneMatch := r.Header.Get("If-None-Match")
		if etagMatches(ifNoneMatch, w.Header().Get("ETag")) {
			w.WriteHeader(http.StatusNotModified)
			return
		}

		cw := &cacheResponseWriter{ResponseWriter: w}
		next.ServeHTTP(cw, r)

		status := cw.statusCode
		if status == 0 {
			status = http.StatusOK
		}

		if status == http.StatusOK && cw.buf.Len() > 0 && w.Header().Get("ETag") == "" {
			sum := sha256.Sum256(cw.buf.Bytes())
			w.Header().Set("ETag", `"`+hex.EncodeToString(sum[:16])+`"`)
		}

		if status == http.StatusOK && etagMatches(ifNoneMatch, w.Header().Get("ETag")) {
			w.WriteHeader(http.StatusNotModified)
			return
		}

		w.WriteHeader(status)
		if cw.buf.Len() > 0 {
			_, _ = w.Write(cw.buf.Bytes())
		}
	})
}
