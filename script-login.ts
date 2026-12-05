interface LoginCredentials {
    coren: string;
    senha: string;
}

document.addEventListener('DOMContentLoaded', (): void => {
    // 1. Atualizar Hora e Data em Tempo Real
    const updateDateTime = (): void => {
        const now: Date = new Date();
        
        const clockElement = document.getElementById('clock') as HTMLElement | null;
        const dateElement = document.getElementById('current-date') as HTMLElement | null;

        if (clockElement) {
            const hours: string = String(now.getHours()).padStart(2, '0');
            const minutes: string = String(now.getMinutes()).padStart(2, '0');
            clockElement.textContent = `${hours}:${minutes}`;
        }

        if (dateElement) {
            const daysOfWeek: readonly string[] = [
                'Domingo', 'Segunda-Feira', 'Terça-Feira', 
                'Quarta-Feira', 'Quinta-Feira', 'Sexta-Feira', 'Sábado'
            ];
            const months: readonly string[] = [
                'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
                'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
            ];

            const dayName: string = daysOfWeek[now.getDay()];
            const dayNumber: number = now.getDate();
            const monthName: string = months[now.getMonth()];
            const year: number = now.getFullYear();

            dateElement.textContent = `${dayName}, ${dayNumber} de ${monthName} de ${year}`;
        }
    };

    updateDateTime();
    window.setInterval(updateDateTime, 1000);

    // 2. Alternar Visibilidade da Senha
    const togglePasswordBtn = document.getElementById('toggle-password') as HTMLButtonElement | null;
    const passwordInput = document.getElementById('senha') as HTMLInputElement | null;

    if (togglePasswordBtn && passwordInput) {
        const eyeIcon = togglePasswordBtn.querySelector('i') as HTMLElement | null;

        togglePasswordBtn.addEventListener('click', (): void => {
            const isPassword: boolean = passwordInput.type === 'password';
            passwordInput.type = isPassword ? 'text' : 'password';
            
            if (eyeIcon) {
                eyeIcon.classList.toggle('fa-eye-slash', !isPassword);
                eyeIcon.classList.toggle('fa-eye', isPassword);
            }
        });
    }

    // 3. Simulação de Envio do Formulário
    const loginForm = document.getElementById('login-form') as HTMLFormElement | null;
    const corenInput = document.getElementById('coren') as HTMLInputElement | null;

    if (loginForm && corenInput && passwordInput) {
        loginForm.addEventListener('submit', (e: SubmitEvent): void => {
            e.preventDefault();

            const credentials: LoginCredentials = {
                coren: corenInput.value.trim(),
                senha: passwordInput.value.trim()
            };

            if (credentials.coren && credentials.senha) {
                alert(`Autenticando COREN: ${credentials.coren}...`);
                // Exemplo de redirecionamento: window.location.href = 'dashboard.html';
            }
        });
    }
});
