import { showToast } from './toast';

interface AuthFormConfig {
  formId: string;
  endpoint: string;
  loadingLabel: string;
  successMessage: string;
  failureMessage: string;
  redirectTo: string;
  includeCredentials?: boolean;
  onSuccess?: (data: { jwt_token?: string; message?: string }) => void;
}

function initPasswordToggle(): void {
  const toggleBtn = document.querySelector<HTMLButtonElement>('.toggle-password');
  const passwordInput = document.getElementById('password') as HTMLInputElement | null;
  if (!toggleBtn || !passwordInput) return;

  toggleBtn.addEventListener('click', () => {
    const nextType = passwordInput.getAttribute('type') === 'password' ? 'text' : 'password';
    passwordInput.setAttribute('type', nextType);
    const useEl = toggleBtn.querySelector('use');
    if (useEl) {
      useEl.setAttribute('href', nextType === 'password' ? '#icon-eye' : '#icon-eye-off');
    }
  });
}

function checkPasswordStrength(password: string): number {
  let score = 0;
  if (password.length >= 8) score++;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++;
  if (/\d/.test(password)) score++;
  if (/[^a-zA-Z\d]/.test(password)) score++;
  return score;
}

function initPasswordStrength(): void {
  const passwordInput = document.getElementById('password') as HTMLInputElement | null;
  const strengthBar = document.querySelector<HTMLElement>('.strength-bar');
  const strengthText = document.querySelector<HTMLElement>('.strength-text');
  if (!passwordInput || !strengthBar || !strengthText) return;

  const messages = ['Weak', 'Medium', 'Strong', 'Very Strong'];
  const colors = ['#ef4444', '#f59e0b', '#22c55e', '#10b981'];

  passwordInput.addEventListener('input', () => {
    if (passwordInput.value.length === 0) {
      strengthBar.style.width = '0';
      strengthBar.style.backgroundColor = '';
      strengthText.textContent = '';
      return;
    }

    const score = checkPasswordStrength(passwordInput.value);
    const idx = Math.max(0, score - 1);
    const width = ((idx + 1) / 4) * 100;

    strengthBar.style.width = `${width}%`;
    strengthBar.style.backgroundColor = colors[idx];
    strengthText.textContent = messages[idx];
    strengthText.style.color = colors[idx];
  });
}

function initAuthForm(config: AuthFormConfig): void {
  const form = document.getElementById(config.formId) as HTMLFormElement | null;
  if (!form) return;

  const apiUrl = form.dataset.apiUrl ?? '';

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const submitButton = form.querySelector<HTMLButtonElement>('button[type="submit"]');
    const emailInput = document.getElementById('email') as HTMLInputElement | null;
    const passwordInput = document.getElementById('password') as HTMLInputElement | null;
    if (!submitButton || !emailInput || !passwordInput) return;

    const originalContent = submitButton.innerHTML;
    submitButton.disabled = true;
    submitButton.innerHTML = `<svg class="icon icon--spin" aria-hidden="true"><use href="#icon-spinner"></use></svg> ${config.loadingLabel}`;

    try {
      const response = await fetch(`${apiUrl}${config.endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: emailInput.value,
          password: passwordInput.value,
        }),
        ...(config.includeCredentials ? { credentials: 'include' as RequestCredentials } : {}),
      });

      let data: { jwt_token?: string; message?: string } = {};
      try {
        data = (await response.json()) as { jwt_token?: string; message?: string };
      } catch {
        data = {};
      }

      if (response.ok) {
        config.onSuccess?.(data);
        showToast(config.successMessage, 'success');
        setTimeout(() => {
          window.location.href = config.redirectTo;
        }, 1000);
      } else {
        showToast(data.message || config.failureMessage, 'error');
        submitButton.disabled = false;
        submitButton.innerHTML = originalContent;
      }
    } catch {
      showToast('Network error occurred', 'error');
      submitButton.disabled = false;
      submitButton.innerHTML = originalContent;
    }
  });
}

export function initLoginPage(): void {
  initPasswordToggle();
  initAuthForm({
    formId: 'loginForm',
    endpoint: '/auth/login',
    loadingLabel: 'Signing in...',
    successMessage: 'Successfully logged in',
    failureMessage: 'Login failed',
    redirectTo: '/',
    includeCredentials: true,
    onSuccess: (data) => {
      if (data.jwt_token) {
        localStorage.setItem('jwt_token', data.jwt_token);
      }
    },
  });
}

export function initRegisterPage(): void {
  initPasswordToggle();
  initPasswordStrength();
  initAuthForm({
    formId: 'registerForm',
    endpoint: '/auth/signup',
    loadingLabel: 'Creating account...',
    successMessage: 'Account created successfully',
    failureMessage: 'Registration failed',
    redirectTo: '/login',
  });
}
