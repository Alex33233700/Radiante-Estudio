const STORAGE_KEY = 'radiante_studio_draft_v1';
const BOOKED_KEY = 'radiante_studio_booked_v1';
const STUDIO_WHATSAPP = '584120000000'; 

const SERVICE_META = {
    'Balayage & Brillo': { price: 85, durationMin: 150 },
    'Corte & Secado': { price: 35, durationMin: 60 },
    'Manicura / Sistemas': { price: 40, durationMin: 90 },
    'Extensiones o Lifting': { price: 45, durationMin: 120 }
};

const SPECIALIST_SLOTS = {
    'Elena Rivas': {
        Martes: {
            morning: ['09:00 AM', '10:00 AM', '11:00 AM', '12:00 PM'],
            afternoon: ['02:00 PM', '03:00 PM', '04:00 PM', '05:00 PM', '06:00 PM'],
            busy: ['12:00 PM']
        },
        Miércoles: {
            morning: ['09:00 AM', '10:00 AM', '11:00 AM'],
            afternoon: ['02:00 PM', '04:00 PM', '05:00 PM'],
            busy: ['10:00 AM']
        }
    },
    'Martina Vega': {
        Martes: {
            morning: ['09:00 AM', '10:30 AM', '12:00 PM'],
            afternoon: ['02:00 PM', '03:30 PM', '05:00 PM'],
            busy: ['02:00 PM']
        }
    },
    'Sofía Méndez': {
        Martes: {
            morning: ['09:00 AM', '10:00 AM', '11:00 AM', '12:00 PM'],
            afternoon: ['01:30 PM', '03:00 PM', '04:30 PM', '06:00 PM'],
            busy: ['11:00 AM', '03:00 PM']
        }
    },
    'Laura Castillo': {
        Martes: {
            morning: ['09:30 AM', '11:00 AM', '12:30 PM'],
            afternoon: ['02:00 PM', '03:30 PM', '05:00 PM'],
            busy: ['05:00 PM']
        }
    }
};

document.addEventListener('DOMContentLoaded', () => {
    const dialog = document.getElementById('quickBookingSheet');
    const openButtons = document.querySelectorAll('[data-open-sheet]');
    const closeBtn = document.getElementById('closeSheetBtn');
    const cancelBtn = document.getElementById('cancelSheetBtn');
    const nextBtn = document.getElementById('sheetNextBtn');
    const summaryEl = document.getElementById('sheetSummary');

    const menuToggle = document.getElementById('menuToggle');
    const navLinks = document.getElementById('navLinks');

    const defaultState = {
        specialist: 'Elena Rivas',
        role: 'Estilista Principal',
        service: 'Balayage & Brillo',
        price: 85,
        durationMin: 150,
        day: 'Martes',
        time: ''
    };

    const state = loadState();
    let bookedMap = loadBookedMap();

    function loadState() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) return { ...defaultState };
            return { ...defaultState, ...JSON.parse(raw) };
        } catch {
            return { ...defaultState };
        }
    }

    function saveState() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        } catch {
            // Ignorar si el navegador bloquea storage
        }
    }

    function loadBookedMap() {
        try {
            const raw = localStorage.getItem(BOOKED_KEY);
            return raw ? JSON.parse(raw) : {};
        } catch {
            return {};
        }
    }

    function saveBookedMap() {
        try {
            localStorage.setItem(BOOKED_KEY, JSON.stringify(bookedMap));
        } catch {
            // Ignorar si el navegador bloquea storage
        }
    }

    function getSlotKey(specialist, day) {
        return `${specialist}__${day}`;
    }

    function getSlotsConfig(specialist, day) {
        const bySpec = SPECIALIST_SLOTS[specialist] || {};
        const base = bySpec[day] || {
            morning: ['09:00 AM', '10:00 AM', '11:00 AM'],
            afternoon: ['02:00 PM', '04:00 PM', '05:30 PM'],
            busy: []
        };

        const extraBusy = bookedMap[getSlotKey(specialist, day)] || [];
        const busySet = new Set([...(base.busy || []), ...extraBusy]);

        return {
            morning: base.morning || [],
            afternoon: base.afternoon || [],
            busySet
        };
    }

    function markSlotAsBooked(specialist, day, time) {
        if (!time) return;
        const key = getSlotKey(specialist, day);
        const current = new Set(bookedMap[key] || []);
        current.add(time);
        bookedMap[key] = Array.from(current);
        saveBookedMap();
    }

    function formatDuration(minutes) {
        if (!minutes) return '—';
        const h = Math.floor(minutes / 60);
        const m = minutes % 60;
        if (h && m) return `${h}h ${m}m`;
        if (h) return `${h}h`;
        return `${m} min`;
    }

    function syncPickerUI(containerId, attrName, value) {
        const container = document.getElementById(containerId);
        if (!container) return;

        let matched = false;
        container.querySelectorAll('button').forEach((btn) => {
            const isMatch = btn.dataset[attrName] === value;
            btn.classList.toggle('is-selected', isMatch);
            btn.setAttribute('aria-checked', String(isMatch));
            if (isMatch) matched = true;
        });

        if (!matched) {
            const first = container.querySelector('button');
            if (first) {
                first.classList.add('is-selected');
                first.setAttribute('aria-checked', 'true');
            }
        }
    }

    function ensureSlotsSection() {
        const footer = dialog?.querySelector('.sheet-footer');
        if (!footer || document.getElementById('slotsSection')) return;

        const section = document.createElement('div');
        section.id = 'slotsSection';
        section.className = 'slots-section';
        section.innerHTML = `
            <h3 id="slotsHeading" class="slots-heading"></h3>
            <div class="slots-group" id="morningSlotsRow">
                <span class="slots-period">Mañana:</span>
            </div>
            <div class="slots-group" id="afternoonSlotsRow">
                <span class="slots-period">Tarde:</span>
            </div>
        `;
        footer.parentNode.insertBefore(section, footer);
    }

    function ensureReceiptBox() {
        const footer = dialog?.querySelector('.sheet-footer');
        if (!footer || document.getElementById('liveReceiptBox')) return;

        const box = document.createElement('div');
        box.id = 'liveReceiptBox';
        box.className = 'sheet-receipt';
        box.innerHTML = `
            <div class="sheet-receipt-row"><span>Especialista</span><strong id="recSpecialist"></strong></div>
            <div class="sheet-receipt-row"><span>Servicio</span><strong id="recService"></strong></div>
            <div class="sheet-receipt-row"><span>Duración aprox.</span><strong id="recDuration"></strong></div>
            <div class="sheet-receipt-row"><span>Día y hora</span><strong id="recSchedule"></strong></div>
            <div class="sheet-receipt-row is-total"><span>Total estimado</span><strong id="recPrice"></strong></div>
        `;
        footer.parentNode.insertBefore(box, footer);
    }

    function renderSlots() {
        ensureSlotsSection();

        const heading = document.getElementById('slotsHeading');
        const morningRow = document.getElementById('morningSlotsRow');
        const afternoonRow = document.getElementById('afternoonSlotsRow');
        if (!heading || !morningRow || !afternoonRow) return;

        heading.textContent = `Horarios disponibles para ${state.specialist}`;

        const { morning, afternoon, busySet } = getSlotsConfig(state.specialist, state.day);
        const allSlots = [...morning, ...afternoon];
        const firstFree = allSlots.find((slot) => !busySet.has(slot)) || '';

        if (!state.time || !allSlots.includes(state.time) || busySet.has(state.time)) {
            state.time = firstFree;
        }

        const buildGroup = (row, list) => {
            const label = row.querySelector('.slots-period');
            row.innerHTML = '';
            if (label) row.appendChild(label);

            list.forEach((slot) => {
                const isBusy = busySet.has(slot);
                const isSelected = !isBusy && state.time === slot;

                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = `slot-btn${isBusy ? ' is-busy' : ''}${isSelected ? ' is-selected' : ''}`;
                btn.dataset.time = slot;
                btn.disabled = isBusy;
                btn.setAttribute('aria-pressed', String(isSelected));
                btn.textContent = isBusy ? `${slot} (Ocupado)` : slot;

                if (!isBusy) {
                    btn.addEventListener('click', () => {
                        state.time = slot;
                        saveState();
                        updateUI();
                    });
                }

                row.appendChild(btn);
            });
        };

        buildGroup(morningRow, morning);
        buildGroup(afternoonRow, afternoon);
    }

    function updateUI() {
        syncPickerUI('specialistPicker', 'specialist', state.specialist);
        syncPickerUI('servicePicker', 'service', state.service);
        syncPickerUI('dayPicker', 'day', state.day);

        const meta = SERVICE_META[state.service] || {
            price: Number(state.price) || 0,
            durationMin: Number(state.durationMin) || 60
        };
        state.price = meta.price;
        state.durationMin = meta.durationMin;

        renderSlots();

        const scheduleLabel = state.time ? `${state.day} · ${state.time}` : `${state.day} (Sin cupo libre)`;

        if (summaryEl) {
            summaryEl.textContent = `${state.specialist} · ${state.service} · ${scheduleLabel} ($${state.price})`;
        }

        const recSpecialist = document.getElementById('recSpecialist');
        const recService = document.getElementById('recService');
        const recDuration = document.getElementById('recDuration');
        const recSchedule = document.getElementById('recSchedule');
        const recPrice = document.getElementById('recPrice');

        if (recSpecialist) recSpecialist.textContent = state.specialist;
        if (recService) recService.textContent = state.service;
        if (recDuration) recDuration.textContent = formatDuration(state.durationMin);
        if (recSchedule) recSchedule.textContent = scheduleLabel;
        if (recPrice) recPrice.textContent = `$${state.price}`;

        if (nextBtn) {
            nextBtn.disabled = !state.time;
        }
    }

    function bindSingleSelect(containerId, onSelect) {
        const container = document.getElementById(containerId);
        if (!container) return;

        container.addEventListener('click', (event) => {
            const btn = event.target.closest('button');
            if (!btn) return;
            onSelect(btn);
            saveState();
            updateUI();
        });
    }

    bindSingleSelect('specialistPicker', (btn) => {
        state.specialist = btn.dataset.specialist || state.specialist;
        state.role = btn.dataset.role || state.role;
        state.time = '';
    });

    bindSingleSelect('servicePicker', (btn) => {
        state.service = btn.dataset.service || state.service;
        const meta = SERVICE_META[state.service];
        state.price = meta ? meta.price : Number(btn.dataset.price) || state.price;
        state.durationMin = meta ? meta.durationMin : state.durationMin;
    });

    bindSingleSelect('dayPicker', (btn) => {
        state.day = btn.dataset.day || state.day;
        state.time = '';
    });

    function buildWhatsAppUrl() {
        const text = [
            'Hola Radiante Studio, quiero agendar una cita:',
            `• Especialista: ${state.specialist}`,
            `• Servicio: ${state.service} (${formatDuration(state.durationMin)})`,
            `• Día y hora: ${state.day} · ${state.time || 'Por coordinar'}`,
            `• Total estimado: $${state.price}`
        ].join('\n');

        return `https://wa.me/${STUDIO_WHATSAPP}?text=${encodeURIComponent(text)}`;
    }

    openButtons.forEach((btn) => {
        btn.addEventListener('click', () => {
            if (!dialog) return;
            ensureSlotsSection();
            ensureReceiptBox();
            updateUI();
            if (typeof dialog.showModal === 'function') {
                dialog.showModal();
            } else {
                dialog.setAttribute('open', '');
            }
        });
    });

    function closeDialog() {
        if (!dialog) return;
        if (typeof dialog.close === 'function' && dialog.open) {
            dialog.close();
        } else {
            dialog.removeAttribute('open');
        }
    }

    closeBtn?.addEventListener('click', closeDialog);
    cancelBtn?.addEventListener('click', closeDialog);

    dialog?.addEventListener('click', (event) => {
        if (event.target === dialog) closeDialog();
    });

    nextBtn?.addEventListener('click', () => {
        if (!state.time) return;

        markSlotAsBooked(state.specialist, state.day, state.time);
        const url = buildWhatsAppUrl();
        state.time = '';
        saveState();
        updateUI();

        window.open(url, '_blank', 'noopener,noreferrer');
        closeDialog();
    });

    menuToggle?.addEventListener('click', () => {
        const isOpen = navLinks?.classList.toggle('is-open');
        menuToggle.setAttribute('aria-expanded', String(Boolean(isOpen)));
    });

    ensureSlotsSection();
    ensureReceiptBox();
    updateUI();
});