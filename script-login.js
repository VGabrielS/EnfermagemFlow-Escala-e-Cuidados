// Atualiza relógio e data em tempo real
function updateDateTime() {
    const now = new Date();
    const clockEl = document.getElementById("live-clock");
    const dateEl = document.getElementById("live-date");

    if (!clockEl || !dateEl) return;

    const hours = String(now.getHours()).padStart(2, "0");
    const minutes = String(now.getMinutes()).padStart(2, "0");
    const seconds = String(now.getSeconds()).padStart(2, "0");
    clockEl.textContent = `${hours}:${minutes}:${seconds}`;

    const options = {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric"
    };
    const formattedDate = now.toLocaleDateString("pt-BR", options);
    dateEl.textContent = formattedDate.charAt(0).toUpperCase() + formattedDate.slice(1);
}

updateDateTime();
setInterval(updateDateTime, 1000);

// Alterna visibilidade da senha
const toggleBtn = document.getElementById("toggle-password");
const passwordInput = document.getElementById("password");
const eyeIcon = document.getElementById("eye-icon");

if (toggleBtn && passwordInput && eyeIcon) {
    toggleBtn.addEventListener("click", () => {
        const isPassword = passwordInput.type === "password";
        passwordInput.type = isPassword ? "text" : "password";

        if (isPassword) {
            eyeIcon.innerHTML = `
                <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
                <line x1="1" y1="1" x2="23" y2="23"></line>
            `;
        } else {
            eyeIcon.innerHTML = `
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                <circle cx="12" cy="12" r="3"></circle>
            `;
        }
    });
}

// Validação no envio do formulário
const loginForm = document.getElementById("login-form");
const formMessage = document.getElementById("form-message");
const submitBtn = document.getElementById("submit-btn");

if (loginForm) {
    loginForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const user = document.getElementById("username").value.trim();
        const pass = passwordInput.value.trim();

        if (!user || !pass) {
            formMessage.style.color = "#bd101b";
            formMessage.textContent = "Por favor, preencha todos os campos obrigatórios.";
            return;
        }

        submitBtn.disabled = true;
        formMessage.style.color = "#103b70";
        formMessage.textContent = "Autenticando credenciais...";

        setTimeout(() => {
            submitBtn.disabled = false;
            formMessage.style.color = "#103b70";
            formMessage.textContent = "Validação concluída. Conectando ao sistema...";
        }, 1000);
    });
}
