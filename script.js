
const DEFAULT_COURTS = [
    { id: 'C1', name: 'Lapangan 1', type: 'Lapangan Padel', facility: 'Informasi fasilitas tersedia di lokasi', price: 180000, active: true },
    { id: 'C2', name: 'Lapangan 2', type: 'Lapangan Padel', facility: 'Informasi fasilitas tersedia di lokasi', price: 180000, active: true },
    { id: 'C3', name: 'Lapangan 3', type: 'Lapangan Padel', facility: 'Informasi fasilitas tersedia di lokasi', price: 180000, active: true }
];

const DEFAULT_COACHES = [
    { id: 'CO1', name: 'Coach Adrian', price: 100000, active: true },
    { id: 'CO2', name: 'Coach Michelle', price: 120000, active: true }
];

const DEFAULT_PACKAGES = [
    { id: 'P1', name: 'Basic Training', price: 50000 },
    { id: 'P2', name: 'Intensive Training', price: 90000 }
];

let currentUser = null;
let authMode = 'login';
let loginRole = 'customer';
let pendingBooking = read('psc_pending_booking', null);
let selectedBookingTimes = [];

let adminCalendarMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
let coachCalendarMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
let coachSelectedDate = dateToday();
let bookingCalendarMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);


// Penyimpanan data
function read(key, fallback) {
    try {
        const data = localStorage.getItem(key);
        return data ? JSON.parse(data) : fallback;
    } catch (e) {
        return fallback;
    }
}

function write(key, value) {
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {}
}

function getCourts() {
    return read('psc_courts', DEFAULT_COURTS);
}

function getCoaches() {
    return read('psc_coaches', DEFAULT_COACHES);
}

function getPackages() {
    return read('psc_packages', DEFAULT_PACKAGES);
}

function getBookings() {
    return read('psc_bookings', []);
}

function saveBookings(bookings) {
    write('psc_bookings', bookings);
}

function saveCourts(courts) {
    write('psc_courts', courts);
}

function money(number) {
    return new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        maximumFractionDigits: 0
    }).format(Number(number) || 0);
}

function esc(value) {
    return String(value ?? '').replace(/[&<>"']/g, char => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    }[char]));
}

function dateToday() {
    const date = new Date();

    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}


// Menyiapkan website
function init() {
    document.getElementById('bookDate').min = dateToday();
    document.getElementById('bookDate').value = dateToday();

    fillTimes();
    fillSelects();
    renderCourts();
    renderBookingPicker();

    document.getElementById('authForm').addEventListener('submit', authSubmit);
    document.getElementById('bookingForm').addEventListener('submit', submitBooking);
    document.getElementById('paymentForm').addEventListener('submit', submitPayment);
    document.getElementById('coachBlockForm').addEventListener('submit', addCoachBlock);

    document.getElementById('coachBlockDate').min = dateToday();

    ['courtSelect', 'coachSelect', 'packageSelect'].forEach(id => {
        document.getElementById(id).addEventListener('change', () => {
            updateSummary();
            renderBookingPicker();
        });
    });

    document.getElementById('adminCalendarDate').min = dateToday();
    document.getElementById('adminCalendarDate').value = dateToday();

    document.getElementById('adminCalendarDate').addEventListener('change', renderAdminCalendar);
    document.getElementById('adminCalendarCourt').addEventListener('change', renderAdminCalendar);

    document.getElementById('bookDate').addEventListener('change', () => {
        selectedBookingTimes = [];
        updateSummary();
        renderBookingPicker();
    });

    document.getElementById('bookTime').addEventListener('change', () => {
        updateSummary();
        renderBookingPicker();
    });

    selectRole('customer');
    setAuthMode('login');
}


// Pilihan waktu
function fillTimes() {
    const select = document.getElementById('bookTime');

    select.innerHTML = '<option value="">Pilih waktu</option>';

    for (let hour = 7; hour <= 21; hour++) {
        for (let minute of [0, 30]) {
            if (hour === 21 && minute === 30) continue;

            const time = String(hour).padStart(2, '0') + ':' + String(minute).padStart(2, '0');
            const option = document.createElement('option');

            option.value = time;
            option.textContent = time;

            select.appendChild(option);
        }
    }
}


// Mengisi pilihan lapangan, coach, dan paket
function fillSelects() {
    const courtSelect = document.getElementById('courtSelect');

    courtSelect.innerHTML = '<option value="">Pilih lapangan terlebih dahulu</option>';

    getCourts()
        .filter(court => court.active !== false)
        .forEach(court => {
            courtSelect.add(new Option(
                `${court.name} — ${money(court.price)}/jam`,
                court.id
            ));
        });

    courtSelect.value = '';

    const coachSelect = document.getElementById('coachSelect');

    coachSelect.innerHTML = '<option value="">Tanpa coach</option>';

    getCoaches()
        .filter(coach => coach.active !== false)
        .forEach(coach => {
            coachSelect.add(new Option(
                `${coach.name} — ${money(coach.price)}`,
                coach.id
            ));
        });

    const packageSelect = document.getElementById('packageSelect');

    packageSelect.innerHTML = '<option value="">Tanpa paket</option>';

    getPackages().forEach(item => {
        packageSelect.add(new Option(
            `${item.name} — ${money(item.price)}`,
            item.id
        ));
    });

    updateSummary();
}


// Menampilkan daftar lapangan
function renderCourts() {
    const root = document.getElementById('courtCards');

    root.innerHTML = getCourts()
        .filter(court => court.active !== false)
        .map((court, index) => `
            <article class="card">
                <div class="court-photo court-photo-${index % 3}"
                     role="img"
                     aria-label="Gambar ${esc(court.name)}">

                    <svg viewBox="0 0 320 170" width="100%" height="150"
                         preserveAspectRatio="xMidYMid slice">

                        <defs>
                            <linearGradient id="sky${index}" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0" stop-color="${['#b9d7d1', '#c4d8e8', '#d7d0e5'][index % 3]}"/>
                                <stop offset="1" stop-color="#edf0e4"/>
                            </linearGradient>

                            <linearGradient id="floor${index}" x1="0" y1="0" x2="1" y2="1">
                                <stop offset="0" stop-color="${['#3d9472', '#3d7e9a', '#6b8e67'][index % 3]}"/>
                                <stop offset="1" stop-color="#174d3b"/>
                            </linearGradient>
                        </defs>

                        <rect width="320" height="170" fill="url(#sky${index})"/>
                        <path d="M0 50 L320 35 L320 170 L0 170Z" fill="#c8d4c6"/>
                        <path d="M26 38 L294 28 L310 153 L10 153Z"
                              fill="url(#floor${index})"
                              stroke="#e7d8a4"
                              stroke-width="4"/>

                        <path d="M160 33 L160 153 M16 95 L304 90 M70 36 L65 151 M250 31 L257 151"
                              stroke="#f4e7bb"
                              stroke-width="2.5"
                              fill="none"/>

                        <path d="M10 153 L26 38 M310 153 L294 28"
                              stroke="#dce8e2"
                              stroke-width="5"/>

                        <path d="M0 62 L320 48 M0 76 L320 62 M0 90 L320 76"
                              stroke="#ffffff"
                              stroke-opacity=".35"
                              stroke-width="1"/>

                        <rect x="0" y="0" width="320" height="170"
                              fill="#102f25"
                              opacity=".08"/>
                    </svg>

                    <span class="court-photo-label">PADEL COURT ${index + 1}</span>
                </div>

                <h3>${esc(court.name)}</h3>

                <div class="price">
                    ${money(court.price)}
                    <span class="small muted">/ jam</span>
                </div>

                <button onclick="startBooking('${court.id}')">
                    Pilih Lapangan
                </button>
            </article>
        `)
        .join('') || '<div class="card empty">Belum ada lapangan aktif.</div>';
}


// Login dan registrasi
function setAuthMode(mode) {
    if (loginRole !== 'customer' && mode === 'register') return;

    authMode = mode;

    document.getElementById('loginTab').classList.toggle('active', mode === 'login');
    document.getElementById('registerTab').classList.toggle('active', mode === 'register');
    document.getElementById('nameField').style.display = mode === 'register' ? 'block' : 'none';

    document.getElementById('authTitle').textContent =
        mode === 'register' ? 'Buat akun pelanggan' :
        loginRole === 'admin' ? 'Login Admin' :
        loginRole === 'coach' ? 'Login Coach' : 'Selamat datang!';

    document.getElementById('authDesc').textContent =
        mode === 'register' ? 'Daftar untuk mulai melakukan reservasi.' :
        loginRole === 'admin' ? 'Masuk ke halaman pengelolaan Padel Sport Center.' :
        loginRole === 'coach' ? 'Masuk untuk melihat jadwal coaching.' :
        'Masuk ke akun untuk melanjutkan.';

    document.getElementById('authSubmit').textContent =
        mode === 'register' ? 'Daftar akun' : 'Login';

    document.getElementById('registerTab').style.display =
        loginRole === 'customer' ? '' : 'none';
    document.getElementById('loginTab').style.display =
        loginRole === 'customer' ? '' : 'none';
}

function selectRole(role) {
    loginRole = role;
    document.getElementById('customerRoleTab').classList.toggle('active', role === 'customer');
    document.getElementById('adminRoleTab').classList.toggle('active', role === 'admin');
    document.getElementById('coachRoleTab').classList.toggle('active', role === 'coach');

    document.getElementById('authEmail').value = '';
    document.getElementById('authPassword').value = '';
    document.getElementById('authName').value = '';

    setAuthMode('login');
}

function getUsers() {
    const savedUsers = read('psc_users', []);
    const customers = savedUsers.filter(user => user.role === 'customer');

    return [
        ...customers,
        {
            name: 'Administrator',
            email: 'admin@padelsportcenter.com',
            password: 'AdminPsc2026!',
            role: 'admin'
        },
        {
            name: 'Coach Adrian',
            email: 'coach@padelsportcenter.com',
            password: 'CoachPsc2026!',
            role: 'coach'
        }
    ];
}

function authSubmit(event) {
    event.preventDefault();

    const email = document.getElementById('authEmail').value.trim().toLowerCase();
    const password = document.getElementById('authPassword').value;
    const name = document.getElementById('authName').value.trim();
    const users = getUsers();

    if (authMode === 'register') {
        if (loginRole !== 'customer') return;

        if (!name) {
            alert('Isi nama lengkap terlebih dahulu.');
            return;
        }

        if (users.some(user => user.email.toLowerCase() === email)) {
            alert('Email sudah terdaftar.');
            return;
        }

        const customers = read('psc_users', []).filter(user => user.role === 'customer');
        customers.push({ name, email, password, role: 'customer' });
        write('psc_users', customers);

        alert('Pendaftaran berhasil. Silakan login.');
        setAuthMode('login');
        return;
    }

    const user = users.find(item =>
        item.email.toLowerCase() === email &&
        item.password === password &&
        item.role === loginRole
    );

    if (!user) {
        alert('Email atau password tidak sesuai dengan jenis login yang dipilih.');
        return;
    }

    login(user);
}


function login(user) {
    currentUser = user;

    document.getElementById('authView').classList.add('hidden');
    document.getElementById('appView').classList.remove('hidden');

    document.getElementById('topNav').classList.toggle(
        'hidden',
        user.role !== 'customer'
    );

    showPage(
        user.role === 'admin' ? 'admin' :
        user.role === 'coach' ? 'coach' : 'home'
    );
}

function logout() {
    currentUser = null;
    pendingBooking = null;

    document.getElementById('appView').classList.add('hidden');
    document.getElementById('authView').classList.remove('hidden');
    document.getElementById('topNav').classList.remove('hidden');
    selectRole('customer');
}

function backToLogin() {
    logout();
    window.scrollTo({ top: 0, behavior: 'smooth' });
}


// Navigasi halaman
function showPage(page) {
    if (!currentUser) return;
    if (currentUser.role === 'admin' && page !== 'admin') return;
    if (currentUser.role === 'coach' && page !== 'coach') return;
    if (currentUser.role === 'customer' && ['admin', 'coach'].includes(page)) return;

    ['home', 'booking', 'payment', 'mybookings', 'admin', 'coach'].forEach(name => {
        document.getElementById('page-' + name).classList.toggle('hidden', name !== page);
    });

    if (page === 'booking') {
        fillSelects();
        document.getElementById('bookingMessage').classList.add('hidden');
        renderBookingPicker();
    }

    if (page === 'payment') renderPaymentSummary();
    if (page === 'mybookings') renderMyBookings();
    if (page === 'admin') renderAdmin();
    if (page === 'coach') renderCoach();

    window.scrollTo({ top: 0, behavior: 'smooth' });
}


// Kalender reservasi
function shiftBookingMonth(delta) {
    bookingCalendarMonth = new Date(
        bookingCalendarMonth.getFullYear(),
        bookingCalendarMonth.getMonth() + delta,
        1
    );

    renderBookingPicker();
}

function chooseBookingDate(date) {
    document.getElementById('bookDate').value = date;
    selectedBookingTimes = [];

    updateSummary();
    renderBookingPicker();
}

function chooseBookingCourt(id) {
    document.getElementById('courtSelect').value = id;
    selectedBookingTimes = [];

    updateSummary();
    renderBookingPicker();
}

function chooseBookingTime(time) {
    const index = selectedBookingTimes.indexOf(time);

    if (index >= 0) {
        selectedBookingTimes.splice(index, 1);
    } else {
        selectedBookingTimes.push(time);
        selectedBookingTimes.sort((a, b) => toMinutes(a) - toMinutes(b));
    }

    if (!selectedBookingTimes.length) {
        document.getElementById('bookTime').value = '';
    } else {
        const minutes = selectedBookingTimes.map(toMinutes);
        const contiguous = minutes.every((value, i) =>
            i === 0 || value === minutes[i - 1] + 60
        );

        if (!contiguous) {
            selectedBookingTimes = [time];
        }

        document.getElementById('bookTime').value = selectedBookingTimes[0];
    }

    updateSummary();
    renderBookingPicker();
}

function toMinutes(time) {
    const [hour, minute] = time.split(':').map(Number);
    return hour * 60 + minute;
}

function fromMinutes(minutes) {
    const hour = Math.floor(minutes / 60);
    const minute = minutes % 60;

    return String(hour).padStart(2, '0') + ':' + String(minute).padStart(2, '0');
}


// Mengecek ketersediaan slot
function slotIsBusy(date, time, duration, courtId) {
    const bookings = getBookings();

    return bookings.some(booking => {
        if (
            booking.courtId !== courtId ||
            booking.date !== date ||
            booking.status === 'Dibatalkan'
        ) {
            return false;
        }

        const start = toMinutes(booking.time);
        const end = start + Number(booking.duration) * 60;
        const selectedStart = toMinutes(time);
        const selectedEnd = selectedStart + duration * 60;

        return selectedStart < end && selectedEnd > start;
    });
}


// Menampilkan kalender dan pilihan jadwal reservasi
function renderBookingPicker() {
    const date = document.getElementById('bookDate').value || dateToday();
    const courtId = document.getElementById('courtSelect').value;

    document.getElementById('bookingMonthLabel').textContent =
        bookingCalendarMonth.toLocaleDateString('id-ID', {
            month: 'long',
            year: 'numeric'
        });

    const calendar = document.getElementById('bookingCalendar');

    let output = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab']
        .map(day => `<div class="weekday">${day}</div>`)
        .join('');

    const first = new Date(
        bookingCalendarMonth.getFullYear(),
        bookingCalendarMonth.getMonth(),
        1
    );

    const offset = first.getDay();

    const count = new Date(
        bookingCalendarMonth.getFullYear(),
        bookingCalendarMonth.getMonth() + 1,
        0
    ).getDate();

    for (let i = 0; i < offset; i++) {
        output += '<div></div>';
    }

    for (let day = 1; day <= count; day++) {
        const iso = `${bookingCalendarMonth.getFullYear()}-${String(bookingCalendarMonth.getMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

        const disabled = iso < dateToday();

        output += `
            <button type="button"
                class="calendar-day ${iso === date ? 'active' : ''}"
                ${disabled ? 'disabled' : ''}
                onclick="chooseBookingDate('${iso}')">
                ${day}
            </button>
        `;
    }

    calendar.innerHTML = output;

    const courtChoices = document.getElementById('bookingCourtChoices');

    courtChoices.innerHTML = getCourts()
        .filter(court => court.active !== false)
        .map(court => `
            <button type="button"
                class="court-choice ${court.id === courtId ? 'active' : ''}"
                onclick="chooseBookingCourt('${court.id}')">
                ${esc(court.name)} · ${money(court.price)}
            </button>
        `)
        .join('');

    const timeSlots = document.getElementById('bookingTimeSlots');

    let slotOutput = '';

    for (let hour = 7; hour < 22; hour++) {
        const time = String(hour).padStart(2, '0') + ':00';

        const busy = !courtId || slotIsBusy(date, time, 1, courtId);
        const selected = selectedBookingTimes.includes(time);

        slotOutput += `
            <button type="button"
                class="time-slot ${selected ? 'selected' : ''}"
                ${busy ? 'disabled' : ''}
                onclick="chooseBookingTime('${time}')">

                ${time}

                <small>${busy ? 'Tidak tersedia' : 'Tersedia'}</small>
            </button>
        `;
    }

    timeSlots.innerHTML = slotOutput;
    updateSummary();
}


// Menghitung total biaya
function updateSummary() {
    const courtId = document.getElementById('courtSelect').value;
    const coachId = document.getElementById('coachSelect').value;
    const packageId = document.getElementById('packageSelect').value;

    const court = getCourts().find(item => item.id === courtId);
    const coach = getCoaches().find(item => item.id === coachId);
    const packageItem = getPackages().find(item => item.id === packageId);

    const duration = selectedBookingTimes.length || 0;

    const courtPrice = court ? court.price * duration : 0;
    const coachPrice = coach ? coach.price * duration : 0;
    const packagePrice = packageItem ? packageItem.price : 0;

    const total = courtPrice + coachPrice + packagePrice;

    const summary = document.getElementById('bookingSummary');

    if (!court || duration === 0) {
        summary.textContent = 'Pilih lapangan dan waktu untuk melihat estimasi biaya.';
        return;
    }

    summary.innerHTML = `
        Lapangan: ${money(courtPrice)}<br>
        Coach: ${money(coachPrice)}<br>
        Paket: ${money(packagePrice)}<br>
        <strong>Total: ${money(total)}</strong>
    `;
}


// Memulai reservasi dari halaman beranda
function startBooking(courtId) {
    showPage('booking');
    chooseBookingCourt(courtId);
}


// Menyimpan reservasi
function submitBooking(event) {
    event.preventDefault();

    const courtId = document.getElementById('courtSelect').value;
    const coachId = document.getElementById('coachSelect').value;
    const packageId = document.getElementById('packageSelect').value;
    const date = document.getElementById('bookDate').value;

    const court = getCourts().find(item => item.id === courtId);
    const coach = getCoaches().find(item => item.id === coachId);
    const packageItem = getPackages().find(item => item.id === packageId);

    if (!court) {
        showBookingMsg('Silakan pilih lapangan terlebih dahulu.', 'error');
        return;
    }

    if (!date || !selectedBookingTimes.length) {
        showBookingMsg('Silakan pilih tanggal dan waktu reservasi.', 'error');
        return;
    }

    const duration = selectedBookingTimes.length;
    const startTime = selectedBookingTimes[0];

    if (date < dateToday()) {
        showBookingMsg('Tanggal reservasi tidak boleh sudah lewat.', 'error');
        return;
    }

    if (slotIsBusy(date, startTime, duration, courtId)) {
        showBookingMsg('Jadwal tersebut sudah dipesan. Silakan pilih waktu lain.', 'error');
        renderBookingPicker();
        return;
    }

    const total =
        court.price * duration +
        (coach ? coach.price * duration : 0) +
        (packageItem ? packageItem.price : 0);

    pendingBooking = {
        id: 'PSC-' + Date.now(),
        userName: currentUser.name,
        userEmail: currentUser.email,
        courtId,
        courtName: court.name,
        date,
        time: startTime,
        duration,
        coachId: coach ? coach.id : '',
        coachName: coach ? coach.name : '-',
        packageName: packageItem ? packageItem.name : '-',
        total
    };

    write('psc_pending_booking', pendingBooking);
    showPage('payment');
}

function showBookingMsg(message, type) {
    const element = document.getElementById('bookingMessage');

    element.textContent = message;
    element.className = 'notice ' + (type === 'error' ? 'error' : 'success');
}


// Pembayaran
function renderPaymentSummary() {
    const summary = document.getElementById('paymentSummary');

    if (!pendingBooking) {
        summary.innerHTML = '<p class="muted">Belum ada reservasi yang dipilih.</p>';
        return;
    }

    summary.innerHTML = `
        <p class="muted small">Kode reservasi</p>
        <strong>${esc(pendingBooking.id)}</strong>
        <p><strong>${esc(pendingBooking.courtName)}</strong><br>
        ${esc(pendingBooking.date)} • ${esc(pendingBooking.time)} (${pendingBooking.duration} jam)</p>
        <p>Coach: ${esc(pendingBooking.coachName)}<br>
        Paket: ${esc(pendingBooking.packageName)}</p>
        <h2>${money(pendingBooking.total)}</h2>
    `;
}

function submitPayment(event) {
    event.preventDefault();

    if (!pendingBooking) {
        alert('Data reservasi tidak ditemukan. Silakan lakukan reservasi kembali.');
        showPage('booking');
        return;
    }

    const method = document.getElementById('paymentMethod').value;
    const booking = {
        ...pendingBooking,
        paymentMethod: method,
        paymentStatus: method === 'Bayar di Lokasi' ? 'Dibayar di lokasi' : 'Menunggu pembayaran',
        status: 'Dikonfirmasi'
    };

    const bookings = getBookings();
    bookings.push(booking);
    saveBookings(bookings);

    pendingBooking = null;
    write('psc_pending_booking', null);
    selectedBookingTimes = [];

    alert('Reservasi berhasil dibuat. Kode reservasi: ' + booking.id);
    showPage('mybookings');
}



// Reservasi pelanggan
function renderMyBookings() {
    const rows = document.getElementById('myBookingRows');

    const list = getBookings().filter(
        booking => booking.userEmail === currentUser.email
    );

    rows.innerHTML = list.length
        ? list.slice().reverse().map(booking => `
            <tr>
                <td>${esc(booking.id)}</td>

                <td>
                    ${esc(booking.date)}<br>
                    ${esc(booking.time)} • ${booking.duration} jam
                </td>

                <td>${esc(booking.courtName)}</td>

                <td>
                    ${esc(booking.coachName)}<br>
                    <span class="muted">${esc(booking.packageName)}</span>
                </td>

                <td>${money(booking.total)}</td>

                <td>
                    ${esc(booking.paymentStatus)}<br>
                    <span class="muted">${esc(booking.paymentMethod)}</span>
                </td>

                <td>${esc(booking.status)}</td>

                <td>
                    ${booking.status !== 'Dibatalkan'
                        ? `<button class="danger small" onclick="cancelBooking('${booking.id}')">Batalkan</button>`
                        : '-'}
                </td>
            </tr>
        `).join('')
        : `
            <tr>
                <td colspan="8" class="empty">
                    Belum ada reservasi. Silakan buat reservasi baru.
                </td>
            </tr>
        `;
}

function cancelBooking(id) {
    if (!confirm('Batalkan reservasi ini?')) return;

    saveBookings(
        getBookings().map(booking =>
            booking.id === id
                ? { ...booking, status: 'Dibatalkan' }
                : booking
        )
    );

    renderMyBookings();
}


// Dashboard admin
function renderAdmin() {
    const all = getBookings();

    document.getElementById('adminStats').innerHTML = `
        <div class="stat">
            <span class="muted">Total reservasi</span>
            <strong>${all.length}</strong>
        </div>

        <div class="stat">
            <span class="muted">Reservasi aktif</span>
            <strong>${all.filter(booking =>
                !['Dibatalkan', 'Selesai'].includes(booking.status)
            ).length}</strong>
        </div>

        <div class="stat">
            <span class="muted">Belum dibayar</span>
            <strong>${all.filter(booking =>
                booking.paymentStatus === 'Belum dibayar'
            ).length}</strong>
        </div>
    `;

    const rows = document.getElementById('adminBookingRows');

    rows.innerHTML = all.length
        ? all.slice().reverse().map(booking => `
            <tr>
                <td>${esc(booking.id)}</td>

                <td>
                    ${esc(booking.userName)}<br>
                    <span class="muted">${esc(booking.userEmail)}</span>
                </td>

                <td>
                    ${esc(booking.date)}<br>
                    ${esc(booking.time)} • ${booking.duration} jam
                </td>

                <td>${esc(booking.courtName)}</td>
                <td>${money(booking.total)}</td>

                <td>
                    ${esc(booking.paymentStatus)}<br>
                    ${esc(booking.paymentMethod)}
                </td>

                <td>${esc(booking.status)}</td>
            </tr>
        `).join('')
        : `
            <tr>
                <td colspan="7" class="empty">Belum ada reservasi.</td>
            </tr>
        `;

    const courts = getCourts();

    document.getElementById('adminCourtRows').innerHTML = courts.map(court => `
        <div class="price-edit">
            <div style="flex:2">
                <strong>${esc(court.name)}</strong>
                <div class="muted small">
                    Harga saat ini: ${money(court.price)}/jam
                </div>
            </div>

            <div class="field">
                <label>Harga baru per jam (Rp)</label>
                <input type="number"
                    min="0"
                    step="1000"
                    id="price-${court.id}"
                    value="${Number(court.price)}">
            </div>

            <button onclick="saveCourtPrice('${court.id}')">
                Simpan Harga
            </button>
        </div>
    `).join('');

    const select = document.getElementById('adminCalendarCourt');
    const oldValue = select.value;

    select.innerHTML = courts
        .filter(court => court.active !== false)
        .map(court => `
            <option value="${court.id}">${esc(court.name)}</option>
        `)
        .join('');

    if (courts.some(court => court.id === oldValue)) {
        select.value = oldValue;
    }

    renderAdminCalendar();
}

function saveCourtPrice(id) {
    const input = document.getElementById('price-' + id);
    const price = Number(input.value);

    if (!Number.isFinite(price) || price < 0) {
        alert('Masukkan harga yang valid.');
        return;
    }

    saveCourts(
        getCourts().map(court =>
            court.id === id ? { ...court, price } : court
        )
    );

    fillSelects();
    renderCourts();
    renderAdmin();

    alert('Harga lapangan berhasil diperbarui.');
}


// Kalender admin
function shiftAdminMonth(delta) {
    adminCalendarMonth = new Date(
        adminCalendarMonth.getFullYear(),
        adminCalendarMonth.getMonth() + delta,
        1
    );

    renderAdminCalendar();
}

function renderAdminCalendar() {
    const dateInput = document.getElementById('adminCalendarDate');

    if (!dateInput) return;

    const date = dateInput.value || dateToday();
    const courtId = document.getElementById('adminCalendarCourt').value;

    document.getElementById('adminMonthLabel').textContent =
        adminCalendarMonth.toLocaleDateString('id-ID', {
            month: 'long',
            year: 'numeric'
        });

    const calendar = document.getElementById('adminCalendar');

    let output = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab']
        .map(day => `<div class="weekday">${day}</div>`)
        .join('');

    const first = new Date(
        adminCalendarMonth.getFullYear(),
        adminCalendarMonth.getMonth(),
        1
    );

    const offset = first.getDay();

    const count = new Date(
        adminCalendarMonth.getFullYear(),
        adminCalendarMonth.getMonth() + 1,
        0
    ).getDate();

    for (let i = 0; i < offset; i++) {
        output += '<div></div>';
    }

    for (let day = 1; day <= count; day++) {
        const iso = `${adminCalendarMonth.getFullYear()}-${String(adminCalendarMonth.getMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

        const disabled = iso < dateToday();

        output += `
            <button type="button"
                class="calendar-day ${iso === date ? 'active' : ''}"
                ${disabled ? 'disabled' : ''}
                onclick="chooseAdminDate('${iso}')">
                ${day}
            </button>
        `;
    }

    calendar.innerHTML = output;

    const slots = document.getElementById('adminTimeSlots');

    let slotOutput = '';

    for (let hour = 7; hour < 22; hour++) {
        const time = String(hour).padStart(2, '0') + ':00';
        const busy = !courtId || slotIsBusy(date, time, 1, courtId);

        slotOutput += `
            <button type="button"
                class="time-slot"
                ${busy ? 'disabled' : ''}>
                ${time}
                <small>${busy ? 'Dipesan' : 'Tersedia'}</small>
            </button>
        `;
    }

    slots.innerHTML = slotOutput;
}

function chooseAdminDate(date) {
    document.getElementById('adminCalendarDate').value = date;
    renderAdminCalendar();
}


// Jadwal coach
function getCoachBookings() {
    return getBookings().filter(booking =>
        booking.coachId && booking.coachName === currentUser.name
    );
}

function shiftCoachMonth(delta) {
    coachCalendarMonth = new Date(
        coachCalendarMonth.getFullYear(),
        coachCalendarMonth.getMonth() + delta,
        1
    );

    renderCoachCalendar();
}

function chooseCoachDate(date) {
    coachSelectedDate = date;
    renderCoachCalendar();
}

function renderCoachCalendar() {
    const label = document.getElementById('coachMonthLabel');
    const calendar = document.getElementById('coachCalendar');

    if (!label || !calendar) return;

    label.textContent = coachCalendarMonth.toLocaleDateString('id-ID', {
        month: 'long',
        year: 'numeric'
    });

    const bookings = getCoachBookings();

    let output = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab']
        .map(day => `<div class="weekday">${day}</div>`)
        .join('');

    const first = new Date(
        coachCalendarMonth.getFullYear(),
        coachCalendarMonth.getMonth(),
        1
    );

    const offset = first.getDay();

    const count = new Date(
        coachCalendarMonth.getFullYear(),
        coachCalendarMonth.getMonth() + 1,
        0
    ).getDate();

    for (let i = 0; i < offset; i++) {
        output += '<div></div>';
    }

    for (let day = 1; day <= count; day++) {
        const iso = `${coachCalendarMonth.getFullYear()}-${String(coachCalendarMonth.getMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

        const dayBookings = bookings.filter(booking => booking.date === iso);

        const hasBooked = dayBookings.some(booking => booking.status !== 'Dibatalkan');
        const hasCanceled = dayBookings.some(booking => booking.status === 'Dibatalkan');

        const dots =
            (hasBooked ? '<i class="day-dot booked"></i>' : '') +
            (hasCanceled ? '<i class="day-dot canceled"></i>' : '');

        output += `
            <button type="button"
                class="calendar-day coach-day ${iso === coachSelectedDate ? 'active' : ''} ${iso === dateToday() ? 'today' : ''}"
                onclick="chooseCoachDate('${iso}')">

                <span class="day-number">${day}</span>
                <span class="day-dots">${dots}</span>
            </button>
        `;
    }

    calendar.innerHTML = output;

    const title = document.getElementById('coachDayTitle');
    const list = document.getElementById('coachDayBookings');

    title.textContent = 'Jadwal ' +
        new Date(coachSelectedDate + 'T12:00:00').toLocaleDateString('id-ID', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
            year: 'numeric'
        });

    const items = bookings
        .filter(booking => booking.date === coachSelectedDate)
        .sort((a, b) => a.time.localeCompare(b.time));

    list.innerHTML = items.length
        ? items.map(booking => {
            const canceled = booking.status === 'Dibatalkan';
            const status = canceled ? 'Canceled' : 'Booked';

            return `
                <div class="coach-event ${canceled ? 'canceled' : ''}">
                    <strong>
                        ${esc(booking.time)} • ${esc(booking.duration)} jam — ${esc(booking.courtName)}
                    </strong>

                    <div>Pelanggan: ${esc(booking.userName)}</div>
                    <div>Paket: ${esc(booking.packageName || '-')}</div>
                    <div>Kode reservasi: ${esc(booking.id)}</div>

                    <span class="coach-status">${status}</span>
                </div>
            `;
        }).join('')
        : '<div class="notice">Tidak ada jadwal coaching pada tanggal ini.</div>';
}

function renderCoach() {
    const rows = document.getElementById('coachRows');

    const bookings = getCoachBookings().sort((a, b) =>
        (a.date + a.time).localeCompare(b.date + b.time)
    );

    rows.innerHTML = bookings.length
        ? bookings.map(booking => `
            <tr>
                <td>${esc(booking.id)}</td>
                <td>${esc(booking.userName)}</td>

                <td>
                    ${esc(booking.date)}<br>
                    ${esc(booking.time)} • ${booking.duration} jam
                </td>

                <td>${esc(booking.courtName)}</td>
                <td>${esc(booking.packageName)}</td>

                <td>
                    ${booking.status === 'Dibatalkan' ? 'Canceled' : 'Booked'}
                </td>
            </tr>
        `).join('')
        : `
            <tr>
                <td colspan="6" class="empty">Belum ada jadwal coaching.</td>
            </tr>
        `;

    const blocks = getCoachBlocks().filter(item =>
        !item.coachName || item.coachName === currentUser.name
    );

    document.getElementById('coachBlockRows').innerHTML = blocks.length
        ? blocks.map(item => `
            <tr>
                <td>${esc(item.date)}</td>
                <td>${esc(item.start)}–${esc(item.end)}</td>
                <td>${esc(item.note || '-')}</td>
                <td>
                    <button class="danger small" onclick="removeCoachBlock('${item.id}')">
                        Hapus
                    </button>
                </td>
            </tr>
        `).join('')
        : `
            <tr>
                <td colspan="4" class="empty">
                    Belum ada waktu yang ditandai tidak tersedia.
                </td>
            </tr>
        `;

    renderCoachCalendar();
}

document.addEventListener('DOMContentLoaded', init);
