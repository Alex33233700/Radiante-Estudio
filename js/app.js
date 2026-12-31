const STUDIO_WHATSAPP = '584120000000';

const SERVICE_META = {
    'Balayage & Brillo': { price: 85, durationMin: 150 },
    'Corte & Secado': { price: 35, durationMin: 60 },
    'Manicura / Sistemas': { price: 40, durationMin: 90 },
    'Extensiones o Lifting': { price: 45, durationMin: 120 }
};

/* Detección fiable de soporte para transición discreta de display (top layer) */
let supportsDisplayTransition;
function canTransitionDisplay() {
    if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
    if (!window.CSS?.supports?.('transition-behavior', 'allow-discrete') || !document.body) {
        return false;
    }
    const probe = document.createElement('div');
    probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
    document.body.appendChild(probe);
    getComputedStyle(probe).display;
    probe.style.display = 'none';
    supportsDisplayTransition = getComputedStyle(probe).display === 'block';
    probe.remove();
    return supportsDisplayTransition;
}

function supportsTopLayerExit() {
    return window.CSS?.supports?.('overlay', 'auto') && canTransitionDisplay();
}

async function closeTopLayer(element) {
    if (!element || !element.open) return;

    if (!supportsTopLayerExit()) {
        element.setAttribute('data-closing', '');
        const animations = element.getAnimations({ subtree: true });
        if (animations.length > 0) {
            await Promise.race([
                Promise.allSettled(animations.map((a) => a.finished)),
                new Promise((resolve) => setTimeout(resolve, 650))
            ]);
        }
        if (!element.hasAttribute('data-closing')) return;
        element.removeAttribute('data-closing');
    }

    if (typeof element.close === 'function' && element.open) {
        element.close();
    } else {
        element.removeAttribute('open');
    }
}

document.addEventListener('DOMContentLoaded', () => {
    const header = document.querySelector('.header');
    const menuToggle = document.getElementById('menuToggle');
    const navLinks = document.getElementById('navLinks');

    /* Elevación sutil del header al desplazarse */
    if (header) {
        const updateHeaderScroll = () => {
            header.classList.toggle('is-scrolled', window.scrollY > 18);
        };
        updateHeaderScroll();
        window.addEventListener('scroll', updateHeaderScroll, { passive: true });
    }

    /* Menú móvil accesible */
    if (menuToggle && navLinks) {
        menuToggle.addEventListener('click', () => {
            const isOpen = navLinks.classList.toggle('is-open');
            menuToggle.setAttribute('aria-expanded', String(isOpen));
        });

        navLinks.querySelectorAll('a').forEach((link) => {
            link.addEventListener('click', () => {
                navLinks.classList.remove('is-open');
                menuToggle.setAttribute('aria-expanded', 'false');
            });
        });
    }

    /* Animación reversible (bajar y subir) con el mismo efecto silk-rise de la portada */
    const prefersMotion = window.matchMedia?.('(prefers-reduced-motion: no-preference)').matches;
    const animatedTargets = document.querySelectorAll(
        '.hero-eyebrow, .hero-title, .hero-description, .team-box, .hero-actions, .hero-visual, ' +
        '.section-eyebrow, .section-title, .section-subtitle, ' +
        '.service-card, .member-card, .collage-item, .footer-top > *'
    );

    if (animatedTargets.length > 0) {
        if (prefersMotion && 'IntersectionObserver' in window) {
            const observer = new IntersectionObserver(
                (entries) => {
                    entries.forEach((entry) => {
                        if (entry.isIntersecting) {
                            entry.target.classList.add('is-revealed');
                        } else {
                            entry.target.classList.remove('is-revealed');
                        }
                    });
                },
                {
                    threshold: 0.12,
                    rootMargin: '0px 0px -40px 0px'
                }
            );

            animatedTargets.forEach((el, idx) => {
                if (!el.closest('.hero')) {
                    el.style.transitionDelay = `${(idx % 4) * 55}ms`;
                }
                observer.observe(el);
            });
        } else {
            animatedTargets.forEach((el) => el.classList.add('is-revealed'));
        }
    }

    /* --- Mazo de tarjetas con cambio sutil y fluido --- */
    const stackEl = document.getElementById('specialistStack');
    if (stackEl) {
        const cards = Array.from(stackEl.querySelectorAll('.stack-card'));
        const dots = Array.from(document.querySelectorAll('#stackDots .stack-dot'));
        const prevBtn = document.getElementById('stackPrevBtn');
        const nextBtn = document.getElementById('stackNextBtn');
        let activeIndex = 0;
        let autoTimer;

        function renderStack() {
            const total = cards.length;
            cards.forEach((card, i) => {
                const pos = (i - activeIndex + total) % total;
                card.setAttribute('data-pos', String(pos));
            });
            dots.forEach((dot, i) => {
                dot.classList.toggle('is-active', i === activeIndex);
            });
        }

        function goNext() {
            activeIndex = (activeIndex + 1) % cards.length;
            renderStack();
        }

        function goPrev() {
            activeIndex = (activeIndex - 1 + cards.length) % cards.length;
            renderStack();
        }

        function startAuto() {
            stopAuto();
            autoTimer = setInterval(goNext, 4000);
        }

        function stopAuto() {
            if (autoTimer) clearInterval(autoTimer);
        }

        nextBtn?.addEventListener('click', () => { goNext(); startAuto(); });
        prevBtn?.addEventListener('click', () => { goPrev(); startAuto(); });

        dots.forEach((dot) => {
            dot.addEventListener('click', () => {
                activeIndex = Number(dot.dataset.index) || 0;
                renderStack();
                startAuto();
            });
        });

        stackEl.addEventListener('mouseenter', stopAuto);
        stackEl.addEventListener('mouseleave', startAuto);

        renderStack();
        startAuto();
    }

    /* --- Lógica del panel de citas (2 columnas + Calendario semanal bloqueado) --- */
    const dialog = document.getElementById('quickBookingSheet');
    if (!dialog) return;

    const openButtons = document.querySelectorAll('[data-open-sheet]');
    const closeBtn = document.getElementById('closeSheetBtn');
    const nextBtn = document.getElementById('sheetNextBtn');
    const toastEl = document.getElementById('bookingToast');
    const toastTextEl = document.getElementById('bookingToastText');

    const MONTHS_ES = [
        'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
        'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
    ];
    const WEEKDAYS_ES = [
        'Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'
    ];

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Calcular el lunes y el sábado de la semana en curso.
    // Si hoy es domingo (0), se habilita la semana entrante desde el lunes.
    const dayOfWeek = today.getDay(); // 0 = Domingo, 1 = Lunes, ... 6 = Sábado
    const weekStart = new Date(today);
    if (dayOfWeek === 0) {
        weekStart.setDate(today.getDate() + 1);
    } else {
        weekStart.setDate(today.getDate() - (dayOfWeek - 1));
    }
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekStart.getDate() + 5); // Sábado de la semana en curso

    const initialDate = dayOfWeek === 0 ? new Date(weekStart) : new Date(today);

    const state = {
        specialist: 'Elena Rivas',
        role: 'Estilista',
        service: 'Balayage & Brillo',
        price: 85,
        durationMin: 150,
        year: initialDate.getFullYear(),
        month: initialDate.getMonth(),
        dayNum: initialDate.getDate(),
        time: '10:00 AM'
    };

    function isDayAllowed(year, month, day) {
        const candidate = new Date(year, month, day);
        candidate.setHours(0, 0, 0, 0);

        // Nunca permitir domingos
        if (candidate.getDay() === 0) return false;

        // Solo permitir días entre hoy (o lunes si es domingo) y el sábado de la semana en curso
        const minDate = dayOfWeek === 0 ? weekStart : today;
        return candidate >= minDate && candidate <= weekEnd;
    }

    function formatDuration(minutes) {
        const h = Math.floor(minutes / 60);
        const m = minutes % 60;
        if (h && m) return `${h}h ${m}m`;
        if (h) return `${h}h`;
        return `${m} min`;
    }

    function renderCalendar() {
        const monthLabel = document.getElementById('calMonthLabel');
        const daysGrid = document.getElementById('calDaysGrid');
        if (!monthLabel || !daysGrid) return;

        monthLabel.textContent = `${MONTHS_ES[state.month]} ${state.year}`;
        daysGrid.innerHTML = '';

        const firstDay = new Date(state.year, state.month, 1);
        const startOffset = (firstDay.getDay() + 6) % 7; // Lunes primero
        const daysInMonth = new Date(state.year, state.month + 1, 0).getDate();

        for (let i = 0; i < startOffset; i++) {
            daysGrid.appendChild(document.createElement('span'));
        }

        for (let d = 1; d <= daysInMonth; d++) {
            const btn = document.createElement('button');
            const allowed = isDayAllowed(state.year, state.month, d);
            const isSelected = allowed && d === state.dayNum;

            btn.type = 'button';
            btn.className = `cal-day-btn${isSelected ? ' is-selected' : ''}${!allowed ? ' is-locked' : ''}`;
            btn.textContent = String(d);
            btn.disabled = !allowed;

            if (allowed) {
                btn.addEventListener('click', () => {
                    state.dayNum = d;
                    renderCalendar();
                    updateSummary();
                });
            }
            daysGrid.appendChild(btn);
        }
    }

    function renderSlots() {
        const heading = document.getElementById('slotsHeading');
        const morningRow = document.getElementById('morningSlotsRow');
        const afternoonRow = document.getElementById('afternoonSlotsRow');
        if (!heading || !morningRow || !afternoonRow) return;

        heading.textContent = `Horarios disponibles para ${state.specialist}`;

        const morning = ['09:00 AM', '10:00 AM', '11:00 AM', '12:00 PM'];
        const afternoon = ['02:00 PM', '03:00 PM', '04:00 PM', '05:00 PM', '06:00 PM'];
        const busy = new Set(['12:00 PM']);

        const fill = (row, list, labelText) => {
            row.innerHTML = `<span class="slots-period-label">${labelText}</span>`;
            list.forEach((slot) => {
                const isBusy = busy.has(slot);
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = `slot-btn${isBusy ? ' is-busy' : ''}${!isBusy && state.time === slot ? ' is-selected' : ''}`;
                btn.disabled = isBusy;
                btn.textContent = isBusy ? `${slot} (Ocupado)` : slot;
                if (!isBusy) {
                    btn.addEventListener('click', () => {
                        state.time = slot;
                        renderSlots();
                        updateSummary();
                    });
                }
                row.appendChild(btn);
            });
        };

        fill(morningRow, morning, 'Mañana:');
        fill(afternoonRow, afternoon, 'Tarde:');
    }

    function updateSummary() {
        const dateObj = new Date(state.year, state.month, state.dayNum);
        const dayName = WEEKDAYS_ES[dateObj.getDay()];
        const monthName = MONTHS_ES[state.month];

        const elDayName = document.getElementById('selectedDayName');
        const elDateFull = document.getElementById('selectedDateFull');
        const recService = document.getElementById('recService');
        const recSpecialist = document.getElementById('recSpecialist');
        const recDate = document.getElementById('recDate');
        const recTime = document.getElementById('recTime');
        const recPrice = document.getElementById('recPrice');

        if (elDayName) elDayName.textContent = dayName;
        if (elDateFull) elDateFull.textContent = `${state.dayNum} de ${monthName}`;
        if (recService) recService.textContent = `${state.service} • $${state.price}`;
        if (recSpecialist) recSpecialist.textContent = `${state.specialist} (${state.role})`;
        if (recDate) recDate.textContent = `${dayName} ${state.dayNum} de ${monthName}, ${state.year}`;
        if (recTime) recTime.textContent = `${state.time} (Duración aprox: ${formatDuration(state.durationMin)})`;
        if (recPrice) recPrice.textContent = `$${state.price}.00`;
    }

    document.getElementById('calPrevBtn')?.addEventListener('click', () => {
        state.month--;
        if (state.month < 0) { state.month = 11; state.year--; }
        renderCalendar();
    });

    document.getElementById('calNextBtn')?.addEventListener('click', () => {
        state.month++;
        if (state.month > 11) { state.month = 0; state.year++; }
        renderCalendar();
    });

    document.getElementById('specialistPicker')?.addEventListener('click', (e) => {
        const btn = e.target.closest('.team-select-card');
        if (!btn) return;
        document.querySelectorAll('.team-select-card').forEach((b) => {
            b.classList.remove('is-selected');
            b.setAttribute('aria-checked', 'false');
        });
        btn.classList.add('is-selected');
        btn.setAttribute('aria-checked', 'true');
        state.specialist = btn.dataset.specialist;
        state.role = btn.dataset.role || 'Especialista';
        renderSlots();
        updateSummary();
    });

    document.getElementById('servicePicker')?.addEventListener('click', (e) => {
        const btn = e.target.closest('.service-pill');
        if (!btn) return;
        document.querySelectorAll('.service-pill').forEach((b) => {
            b.classList.remove('is-selected');
            b.setAttribute('aria-checked', 'false');
        });
        btn.classList.add('is-selected');
        btn.setAttribute('aria-checked', 'true');
        state.service = btn.dataset.service;
        const meta = SERVICE_META[state.service];
        if (meta) {
            state.price = meta.price;
            state.durationMin = meta.durationMin;
        }
        updateSummary();
    });

    openButtons.forEach((btn) => {
        btn.addEventListener('click', () => {
            if (btn.dataset.presetSpecialist) {
                state.specialist = btn.dataset.presetSpecialist;
                document.querySelectorAll('.team-select-card').forEach((c) => {
                    const match = c.dataset.specialist === state.specialist;
                    c.classList.toggle('is-selected', match);
                    c.setAttribute('aria-checked', String(match));
                    if (match) state.role = c.dataset.role || state.role;
                });
            }
            renderCalendar();
            renderSlots();
            updateSummary();
            if (!dialog.open) dialog.showModal();
        });
    });

    closeBtn?.addEventListener('click', () => closeTopLayer(dialog));

    /* Enrutar cierres nativos (tecla Esc / closedby) por el cierre animado */
    dialog.addEventListener('cancel', (event) => {
        event.preventDefault();
        closeTopLayer(dialog);
    });

    /* Fallback de light-dismiss para navegadores sin closedby="any" */
    if (!('closedBy' in HTMLDialogElement.prototype)) {
        dialog.addEventListener('click', (event) => {
            if (event.target !== dialog) return;
            const rect = dialog.getBoundingClientRect();
            const isDialogContent = (
                rect.top <= event.clientY &&
                event.clientY <= rect.top + rect.height &&
                rect.left <= event.clientX &&
                event.clientX <= rect.left + rect.width
            );
            if (!isDialogContent) {
                closeTopLayer(dialog);
            }
        });
    }

    nextBtn?.addEventListener('click', () => {
        const dateObj = new Date(state.year, state.month, state.dayNum);
        const dateText = `${WEEKDAYS_ES[dateObj.getDay()]} ${state.dayNum} de ${MONTHS_ES[state.month]}, ${state.year}`;
        const text = [
            'Hola Radiante Studio, quiero confirmar una cita:',
            `• Especialista: ${state.specialist}`,
            `• Servicio: ${state.service}`,
            `• Fecha: ${dateText}`,
            `• Hora: ${state.time}`,
            `• Total estimado: $${state.price}.00`
        ].join('\n');

        window.open(`https://wa.me/${STUDIO_WHATSAPP}?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
        closeTopLayer(dialog);
        if (toastEl && toastTextEl) {
            toastTextEl.textContent = `Cita con ${state.specialist} lista en WhatsApp.`;
            toastEl.hidden = false;
            setTimeout(() => { toastEl.hidden = true; }, 4500);
        }
    });

    renderCalendar();
    renderSlots();
    updateSummary();
});
