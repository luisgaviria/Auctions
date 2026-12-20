package utils

import "testing"

func TestEnsureBinaryParameters(t *testing.T) {
	tests := []struct {
		name  string
		input string
		want  string
	}{
		{
			name:  "adds query param when none exist",
			input: "postgresql://user:pass@host:6543/postgres",
			want:  "postgresql://user:pass@host:6543/postgres?binary_parameters=yes",
		},
		{
			name:  "appends query param when others exist",
			input: "postgresql://user:pass@host:6543/postgres?sslmode=disable",
			want:  "postgresql://user:pass@host:6543/postgres?sslmode=disable&binary_parameters=yes",
		},
		{
			name:  "preserves existing binary_parameters",
			input: "postgresql://user:pass@host:6543/postgres?binary_parameters=no",
			want:  "postgresql://user:pass@host:6543/postgres?binary_parameters=no",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := EnsureBinaryParameters(tt.input); got != tt.want {
				t.Errorf("EnsureBinaryParameters(%q) = %q, want %q", tt.input, got, tt.want)
			}
		})
	}
}
