// ==========================================
// KONFIGURASI SUPABASE (Ganti dengan milik Anda)
// ==========================================
const SUPABASE_URL = "https://tdeioedghlydkapxehek.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRkZWlvZWRnaGx5ZGthcHhlaGVrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU4ODY5NTIsImV4cCI6MjExMTQ2Mjk1Mn0.6dgHAgPMpfi1H9GtMqeh96Nk1Km-9PwyVBRXbHhusTY";

const supabaseClient = window.supabase.createClient(
  SUPABASE_URL.trim().replace(/\/rest\/v1\/?$/, "").replace(/\/$/, ""),
  SUPABASE_ANON_KEY.trim()
);

// State Aplikasi
let semuaTransaksi = [];
let userAktif = null;
let roleAktif = "viewer";
const chartInstances = {};

// State untuk Single View (Bendahara / Admin)
let tabKasAktif = "bendahara";
let filterSingle = "semua";
let cariSingle = "";
let bulanSingle = "semua";
let tahunSingle = "semua";

// State untuk Dual View (Viewer)
let filterVBendahara = "semua";
let cariVBendahara = "";
let filterVAdmin = "semua";
let cariVAdmin = "";
let bulanViewer = "semua";
let tahunViewer = "semua";

// State untuk Modal Edit
let notaLamaUrl = null;
let hapusNotaLama = false;

const LABEL_ROLE = {
  admin: "Administrator",
  bendahara: "Bendahara",
  viewer: "Guru TKJ"
};

const NAMA_BULAN = {
  "01": "Januari", "02": "Februari", "03": "Maret",
  "04": "April", "05": "Mei", "06": "Juni",
  "07": "Juli", "08": "Agustus", "09": "September",
  "10": "Oktober", "11": "November", "12": "Desember"
};

const LABEL_BULAN_SINGKAT = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

const escapeHtml = (str) => {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
};

const formatRupiah = (angka) => {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0
  }).format(angka);
};

const formatTanggalIndo = (tanggalStr) => {
  const opsi = { day: "numeric", month: "short", year: "numeric" };
  return new Date(tanggalStr).toLocaleDateString("id-ID", opsi);
};

const formatUkuranFile = (bytes) => {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1048576) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / 1048576).toFixed(1) + " MB";
};

function getLabelPeriode(bulan, tahun) {
  if (bulan === "semua" && tahun === "semua") return "Semua Waktu";
  if (bulan !== "semua" && tahun === "semua") return `Bulan ${NAMA_BULAN[bulan]} (Semua Tahun)`;
  if (bulan === "semua" && tahun !== "semua") return `Tahun ${tahun}`;
  return `${NAMA_BULAN[bulan]} ${tahun}`;
}

function tampilkanToast(pesan, isError = false) {
  const toast = document.getElementById("toast");
  const pesanEl = document.getElementById("toast-pesan");
  if (!toast || !pesanEl) return;

  pesanEl.textContent = pesan;

  const ikonEl = toast.querySelector("i, svg");
  if (ikonEl) {
    ikonEl.outerHTML = isError
      ? `<i data-lucide="alert-circle" class="w-4 h-4 text-white shrink-0"></i>`
      : `<i data-lucide="check-circle-2" class="w-4 h-4 text-sky-400 shrink-0"></i>`;
  }

  if (isError) {
    toast.classList.remove("bg-slate-900");
    toast.classList.add("bg-rose-700");
  } else {
    toast.classList.remove("bg-rose-700");
    toast.classList.add("bg-slate-900");
  }

  if (window.lucide) lucide.createIcons();
  toast.classList.remove("translate-y-20", "opacity-0");
  setTimeout(() => {
    toast.classList.add("translate-y-20", "opacity-0");
  }, 3500);
}

// ==========================================
// NAVIGASI TAB PORTAL (TRANSAKSI VS GRAFIK)
// ==========================================
function setPortalTabSingle(tabDipilih) {
  const btnTransaksi = document.getElementById("portal-tab-transaksi");
  const btnGrafik = document.getElementById("portal-tab-grafik");
  const panelTransaksi = document.getElementById("portal-panel-transaksi");
  const panelGrafik = document.getElementById("portal-panel-grafik");

  if (tabDipilih === "transaksi") {
    btnTransaksi.className = "inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 text-white shadow-sm transition";
    btnGrafik.className = "inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-white/60 transition";
    panelTransaksi.classList.remove("hidden");
    panelGrafik.classList.add("hidden");
  } else {
    btnGrafik.className = "inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 text-white shadow-sm transition";
    btnTransaksi.className = "inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-white/60 transition";
    panelTransaksi.classList.add("hidden");
    panelGrafik.classList.remove("hidden");
    if (chartInstances["chart-single"]) {
      chartInstances["chart-single"].resize();
    }
  }
}

document.getElementById("portal-tab-transaksi").addEventListener("click", () => setPortalTabSingle("transaksi"));
document.getElementById("portal-tab-grafik").addEventListener("click", () => setPortalTabSingle("grafik"));

function aturTabViewerBlok(prefix, mode) {
  const btnTabel = document.getElementById(`${prefix}-tab-tabel`);
  const btnGrafik = document.getElementById(`${prefix}-tab-grafik`);
  const panelTabel = document.getElementById(`${prefix}-panel-tabel`);
  const panelGrafik = document.getElementById(`${prefix}-panel-grafik`);
  const chartKey = `chart-${prefix}`;

  if (mode === "tabel") {
    btnTabel.className = "px-3.5 py-1.5 rounded-lg text-xs font-bold bg-white text-indigo-700 shadow-xs transition";
    btnGrafik.className = "px-3.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900 transition";
    panelTabel.classList.remove("hidden");
    panelGrafik.classList.add("hidden");
  } else {
    btnGrafik.className = "px-3.5 py-1.5 rounded-lg text-xs font-bold bg-white text-indigo-700 shadow-xs transition";
    btnTabel.className = "px-3.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900 transition";
    panelTabel.classList.add("hidden");
    panelGrafik.classList.remove("hidden");
    if (chartInstances[chartKey]) {
      chartInstances[chartKey].resize();
    }
  }
}

document.getElementById("v-bendahara-tab-tabel").addEventListener("click", () => aturTabViewerBlok("v-bendahara", "tabel"));
document.getElementById("v-bendahara-tab-grafik").addEventListener("click", () => aturTabViewerBlok("v-bendahara", "grafik"));
document.getElementById("v-admin-tab-tabel").addEventListener("click", () => aturTabViewerBlok("v-admin", "tabel"));
document.getElementById("v-admin-tab-grafik").addEventListener("click", () => aturTabViewerBlok("v-admin", "grafik"));

// ==========================================
// ISI OPSI TAHUN SECARA OTOMATIS
// ==========================================
function perbaruiOpsiTahun() {
  const tahunSet = new Set([String(new Date().getFullYear())]);
  semuaTransaksi.forEach((item) => {
    if (item.tanggal && item.tanggal.length >= 4) {
      tahunSet.add(item.tanggal.substring(0, 4));
    }
  });

  const daftarTahun = Array.from(tahunSet).sort((a, b) => b.localeCompare(a));

  ["filter-tahun-single", "filter-tahun-viewer"].forEach((selectId) => {
    const el = document.getElementById(selectId);
    if (!el) return;
    const nilaiSebelumnya = el.value;
    el.innerHTML = `<option value="semua">Semua Tahun</option>`;
    daftarTahun.forEach((thn) => {
      const opt = document.createElement("option");
      opt.value = thn;
      opt.textContent = thn;
      el.appendChild(opt);
    });
    if (nilaiSebelumnya === "semua" || daftarTahun.includes(nilaiSebelumnya)) {
      el.value = nilaiSebelumnya;
    }
  });
}

// ==========================================
// GRAFIK VISUAL PEMASUKAN VS PENGELUARAN
// ==========================================
function renderGrafikBulanan({ canvasId, subjudulId, sumberKas, filterBulan, filterTahun }) {
  const canvas = document.getElementById(canvasId);
  if (!canvas || typeof Chart === "undefined") return;

  let tahunGrafik = filterTahun;
  if (tahunGrafik === "semua") {
    const tahunTersedia = semuaTransaksi
      .filter((t) => (t.sumber_kas || "bendahara") === sumberKas && t.tanggal)
      .map((t) => t.tanggal.substring(0, 4))
      .sort((a, b) => b.localeCompare(a));
    tahunGrafik = tahunTersedia[0] || String(new Date().getFullYear());
  }

  const subjudulEl = document.getElementById(subjudulId);
  if (subjudulEl) {
    subjudulEl.textContent = `Perbandingan arus kas bulanan • Tahun ${tahunGrafik}`;
  }

  const dataMasuk = Array(12).fill(0);
  const dataKeluar = Array(12).fill(0);

  semuaTransaksi.forEach((item) => {
    if ((item.sumber_kas || "bendahara") !== sumberKas) return;
    if (!item.tanggal) return;
    const [thn, bln] = item.tanggal.split("-");
    if (thn !== tahunGrafik) return;

    const idxBulan = parseInt(bln, 10) - 1;
    if (idxBulan >= 0 && idxBulan < 12) {
      if (item.tipe === "masuk") dataMasuk[idxBulan] += Number(item.nominal);
      else dataKeluar[idxBulan] += Number(item.nominal);
    }
  });

  const warnaMasuk = LABEL_BULAN_SINGKAT.map((_, idx) => {
    const kodeBln = String(idx + 1).padStart(2, "0");
    return filterBulan === "semua" || filterBulan === kodeBln
      ? "rgba(16, 185, 129, 0.88)"
      : "rgba(16, 185, 129, 0.22)";
  });

  const warnaKeluar = LABEL_BULAN_SINGKAT.map((_, idx) => {
    const kodeBln = String(idx + 1).padStart(2, "0");
    return filterBulan === "semua" || filterBulan === kodeBln
      ? "rgba(244, 63, 94, 0.88)"
      : "rgba(244, 63, 94, 0.22)";
  });

  if (chartInstances[canvasId]) {
    const chart = chartInstances[canvasId];
    chart.data.datasets[0].data = dataMasuk;
    chart.data.datasets[0].backgroundColor = warnaMasuk;
    chart.data.datasets[1].data = dataKeluar;
    chart.data.datasets[1].backgroundColor = warnaKeluar;
    chart.update();
    return;
  }

  chartInstances[canvasId] = new Chart(canvas, {
    type: "bar",
    data: {
      labels: LABEL_BULAN_SINGKAT,
      datasets: [
        {
          label: "Pemasukan",
          data: dataMasuk,
          backgroundColor: warnaMasuk,
          borderColor: "rgb(5, 150, 105)",
          borderWidth: 1,
          borderRadius: 8,
          maxBarThickness: 26
        },
        {
          label: "Pengeluaran",
          data: dataKeluar,
          backgroundColor: warnaKeluar,
          borderColor: "rgb(225, 29, 72)",
          borderWidth: 1,
          borderRadius: 8,
          maxBarThickness: 26
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: {
        mode: "index",
        intersect: false
      },
      plugins: {
        legend: {
          position: "top",
          align: "end",
          labels: {
            usePointStyle: true,
            pointStyle: "circle",
            boxWidth: 8,
            font: {
              family: "'Plus Jakarta Sans', sans-serif",
              size: 12,
              weight: "600"
            }
          }
        },
        tooltip: {
          backgroundColor: "rgb(15, 23, 42)",
          padding: 10,
          cornerRadius: 12,
          titleFont: {
            family: "'Plus Jakarta Sans', sans-serif",
            size: 12,
            weight: "700"
          },
          bodyFont: {
            family: "'Plus Jakarta Sans', sans-serif",
            size: 12
          },
          callbacks: {
            label: function (ctx) {
              return ` ${ctx.dataset.label}: ${formatRupiah(ctx.parsed.y)}`;
            }
          }
        }
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: {
            font: {
              family: "'Plus Jakarta Sans', sans-serif",
              size: 11,
              weight: "600"
            },
            color: "#475569"
          }
        },
        y: {
          beginAtZero: true,
          border: { display: false },
          grid: {
            color: "rgba(203, 213, 225, 0.5)"
          },
          ticks: {
            font: {
              family: "'Plus Jakarta Sans', sans-serif",
              size: 11
            },
            color: "#64748b",
            callback: function (value) {
              if (value >= 1000000) return "Rp " + (value / 1000000).toFixed(1).replace(/\.0$/, "") + " Jt";
              if (value >= 1000) return "Rp " + (value / 1000).toFixed(0) + " Rb";
              return "Rp " + value;
            }
          }
        }
      }
    }
  });
}

// ==========================================
// PENGATURAN TAMPILAN PER ROLE
// ==========================================
function terapkanTampilanRole(namaUser, role) {
  roleAktif = role;
  document.getElementById("user-nama").textContent = namaUser;
  document.getElementById("user-role-badge").textContent = LABEL_ROLE[role] || role;

  const singleView = document.getElementById("single-kas-view");
  const dualView = document.getElementById("dual-kas-view");
  const adminTabBar = document.getElementById("admin-tab-bar");
  const viewerBar = document.getElementById("viewer-bar");
  const btnKelolaUser = document.getElementById("btn-kelola-user");

  singleView.classList.add("hidden");
  dualView.classList.add("hidden");
  adminTabBar.classList.add("hidden");
  viewerBar.classList.add("hidden");
  btnKelolaUser.classList.add("hidden");

  if (role === "bendahara") {
    tabKasAktif = "bendahara";
    singleView.classList.remove("hidden");
    aturModeSingleKas("bendahara", true);
  } else if (role === "admin") {
    tabKasAktif = "admin";
    singleView.classList.remove("hidden");
    adminTabBar.classList.remove("hidden");
    btnKelolaUser.classList.remove("hidden");
    aturTabAdmin("admin");
  } else {
    dualView.classList.remove("hidden");
    viewerBar.classList.remove("hidden");
  }
}

function aturModeSingleKas(sumberKas, bolehEdit) {
  const labelSaldo = document.getElementById("single-label-saldo");
  const bannerReadonly = document.getElementById("banner-admin-readonly");
  const panelForm = document.getElementById("panel-form");
  const panelTabel = document.getElementById("panel-tabel");
  const formSubtitle = document.getElementById("form-subtitle");
  const tabelJudul = document.getElementById("tabel-judul");
  const tabelSubjudul = document.getElementById("tabel-subjudul");
  const chartJudul = document.getElementById("single-chart-judul");

  const namaBuku = sumberKas === "admin" ? "Kas Admin" : "Kas Bendahara";
  labelSaldo.textContent = `Total Saldo ${namaBuku}`;
  chartJudul.textContent = `Grafik Pemasukan vs Pengeluaran (${namaBuku})`;
  tabelJudul.textContent = `Riwayat Arus ${namaBuku}`;
  tabelSubjudul.textContent = bolehEdit
    ? `Daftar transaksi yang dikelola pada ${namaBuku}`
    : `Mode pantau seluruh catatan ${namaBuku}`;

  if (bolehEdit) {
    bannerReadonly.classList.add("hidden");
    panelForm.classList.remove("hidden");
    panelTabel.classList.remove("lg:col-span-12");
    panelTabel.classList.add("lg:col-span-8");
    formSubtitle.textContent = `Buku aktif: ${namaBuku}`;
  } else {
    bannerReadonly.classList.remove("hidden");
    panelForm.classList.add("hidden");
    panelTabel.classList.remove("lg:col-span-8");
    panelTabel.classList.add("lg:col-span-12");
  }
}

function aturTabAdmin(tabDipilih) {
  tabKasAktif = tabDipilih;
  const btnAdmin = document.getElementById("tab-admin-kas");
  const btnBendahara = document.getElementById("tab-bendahara-kas");

  if (tabDipilih === "admin") {
    btnAdmin.className = "inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold bg-white text-indigo-700 shadow-sm transition";
    btnBendahara.className = "inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900 transition";
    aturModeSingleKas("admin", true);
  } else {
    btnBendahara.className = "inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold bg-white text-indigo-700 shadow-sm transition";
    btnAdmin.className = "inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900 transition";
    aturModeSingleKas("bendahara", false);
  }

  renderSeluruhTampilan();
}

document.getElementById("tab-admin-kas").addEventListener("click", () => aturTabAdmin("admin"));
document.getElementById("tab-bendahara-kas").addEventListener("click", () => aturTabAdmin("bendahara"));

document.querySelectorAll(".viewer-view-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".viewer-view-btn").forEach((b) => {
      b.className = "viewer-view-btn px-3.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900 transition";
    });
    btn.className = "viewer-view-btn px-3.5 py-1.5 rounded-lg text-xs font-bold bg-white text-indigo-700 shadow-sm transition";

    const mode = btn.dataset.view;
    const secBendahara = document.getElementById("section-viewer-bendahara");
    const secAdmin = document.getElementById("section-viewer-admin");

    if (mode === "semua") {
      secBendahara.classList.remove("hidden");
      secAdmin.classList.remove("hidden");
    } else if (mode === "bendahara") {
      secBendahara.classList.remove("hidden");
      secAdmin.classList.add("hidden");
    } else {
      secBendahara.classList.add("hidden");
      secAdmin.classList.remove("hidden");
    }
  });
});

// ==========================================
// AUTENTIKASI LOGIN / LOGOUT
// ==========================================
async function muatProfilDanMasuk(session) {
  userAktif = session.user;

  const { data: profil } = await supabaseClient
    .from("profiles")
    .select("nama, role")
    .eq("id", userAktif.id)
    .single();

  const namaTampil = profil?.nama || userAktif.email;
  const roleTampil = profil?.role || "viewer";

  terapkanTampilanRole(namaTampil, roleTampil);

  document.getElementById("auth-loading").classList.add("hidden");
  document.getElementById("login-screen").classList.add("hidden");
  document.getElementById("app-screen").classList.remove("hidden");

  if (window.lucide) lucide.createIcons();
  await muatDataTransaksi();
}

function tampilkanLayarLogin() {
  userAktif = null;
  roleAktif = "viewer";
  document.getElementById("auth-loading").classList.add("hidden");
  document.getElementById("app-screen").classList.add("hidden");
  document.getElementById("login-screen").classList.remove("hidden");
  if (window.lucide) lucide.createIcons();
}

async function inisialisasiAuth() {
  if (window.lucide) lucide.createIcons();

  const { data: { session } } = await supabaseClient.auth.getSession();
  if (session) {
    await muatProfilDanMasuk(session);
  } else {
    tampilkanLayarLogin();
  }
}

document.getElementById("form-login").addEventListener("submit", async (e) => {
  e.preventDefault();

  const email = document.getElementById("login-email").value.trim();
  const password = document.getElementById("login-password").value;
  const errorBox = document.getElementById("login-error");
  const errorText = document.getElementById("login-error-text");
  const btnLogin = document.getElementById("btn-submit-login");
  const teksAsli = btnLogin.innerHTML;

  errorBox.classList.add("hidden");
  btnLogin.disabled = true;
  btnLogin.innerHTML = `<i data-lucide="loader-2" class="w-4 h-4 animate-spin"></i><span>Memverifikasi...</span>`;
  if (window.lucide) lucide.createIcons();

  try {
    const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
    if (error) throw error;

    document.getElementById("form-login").reset();
    await muatProfilDanMasuk(data.session);
    tampilkanToast("Selamat datang kembali!");
  } catch (err) {
    errorText.textContent = err.message === "Invalid login credentials"
      ? "Email atau kata sandi tidak sesuai."
      : err.message;
    errorBox.classList.remove("hidden");
  } finally {
    btnLogin.disabled = false;
    btnLogin.innerHTML = teksAsli;
    if (window.lucide) lucide.createIcons();
  }
});

document.getElementById("btn-logout").addEventListener("click", async () => {
  await supabaseClient.auth.signOut();
  tampilkanLayarLogin();
  tampilkanToast("Anda telah keluar dari sistem.");
});

// ==========================================
// KELOLA PERAN PENGGUNA (ADMIN)
// ==========================================
document.getElementById("btn-kelola-user").addEventListener("click", async () => {
  document.getElementById("modal-users").classList.remove("hidden");
  await muatDaftarPengguna();
});

document.getElementById("tutup-modal-users").addEventListener("click", () => {
  document.getElementById("modal-users").classList.add("hidden");
});

async function muatDaftarPengguna() {
  const tbody = document.getElementById("tabel-users");
  tbody.innerHTML = `<tr><td colspan="2" class="py-6 text-center text-slate-500">Memuat daftar akun...</td></tr>`;

  const { data, error } = await supabaseClient
    .from("profiles")
    .select("*")
    .order("email", { ascending: true });

  if (error) {
    tbody.innerHTML = `<tr><td colspan="2" class="py-4 px-3 text-rose-600">Gagal memuat: ${escapeHtml(error.message)}</td></tr>`;
    return;
  }

  tbody.innerHTML = "";
  data.forEach((u) => {
    const isDiriSendiri = u.id === userAktif.id;
    const tr = document.createElement("tr");
    tr.className = "divide-x divide-slate-200 hover:bg-slate-50";

    tr.innerHTML = `
      <td class="py-2.5 px-3">
        <p class="font-bold text-slate-800">${escapeHtml(u.nama || "-")}</p>
        <p class="text-[11px] text-slate-500">${escapeHtml(u.email)}</p>
      </td>
      <td class="py-2.5 px-3">
        <select onchange="ubahRolePengguna('${u.id}', this.value)" ${isDiriSendiri ? "disabled" : ""} class="w-full bg-white border border-slate-300 rounded-xl px-2 py-1.5 text-xs font-semibold text-slate-800 disabled:bg-slate-100 disabled:text-slate-400">
          <option value="admin" ${u.role === "admin" ? "selected" : ""}>Administrator</option>
          <option value="bendahara" ${u.role === "bendahara" ? "selected" : ""}>Bendahara</option>
          <option value="viewer" ${u.role === "viewer" ? "selected" : ""}>Guru TKJ</option>
        </select>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

window.ubahRolePengguna = async function (targetId, roleBaru) {
  const { error } = await supabaseClient
    .from("profiles")
    .update({ role: roleBaru })
    .eq("id", targetId);

  if (error) {
    tampilkanToast("Gagal mengubah peran: " + error.message, true);
    await muatDaftarPengguna();
    return;
  }

  tampilkanToast("Peran pengguna berhasil diperbarui!");
};

// ==========================================
// AMBIL, FILTER & RENDER DATA TRANSAKSI
// ==========================================
async function muatDataTransaksi() {
  try {
    const { data, error } = await supabaseClient
      .from("transaksi")
      .select("*")
      .order("id", { ascending: false });

    if (error) throw error;

    semuaTransaksi = (data || []).sort((a, b) => new Date(b.tanggal) - new Date(a.tanggal));
    perbaruiOpsiTahun();
    renderSeluruhTampilan();
  } catch (err) {
    console.error("Detail error muat data:", err);
    tampilkanToast("Gagal memuat data: " + err.message, true);
  }
}

function ambilDataTersaring({ sumberKas, filterBulan, filterTahun, filterTipe, kataCari }) {
  return semuaTransaksi.filter((item) => {
    const cocokBuku = (item.sumber_kas || "bendahara") === sumberKas;
    if (!cocokBuku) return false;

    const [thn, bln] = (item.tanggal || "").split("-");
    const cocokBulan = filterBulan === "semua" || bln === filterBulan;
    const cocokTahun = filterTahun === "semua" || thn === filterTahun;
    const cocokTipe = filterTipe === "semua" || item.tipe === filterTipe;
    const cocokKata = item.keterangan.toLowerCase().includes(kataCari.toLowerCase());

    return cocokBulan && cocokTahun && cocokTipe && cocokKata;
  });
}

function renderBlokKas({ sumberKas, idSaldo, idMasuk, idKeluar, idPeriode, idTabel, filterBulan, filterTahun, filterTipe, kataCari, bolehKelola }) {
  const dataPeriode = ambilDataTersaring({
    sumberKas,
    filterBulan,
    filterTahun,
    filterTipe: "semua",
    kataCari: ""
  });

  let totalMasuk = 0;
  let totalKeluar = 0;

  dataPeriode.forEach((item) => {
    if (item.tipe === "masuk") totalMasuk += Number(item.nominal);
    else totalKeluar += Number(item.nominal);
  });

  document.getElementById(idMasuk).textContent = formatRupiah(totalMasuk);
  document.getElementById(idKeluar).textContent = formatRupiah(totalKeluar);
  document.getElementById(idSaldo).textContent = formatRupiah(totalMasuk - totalKeluar);
  if (idPeriode) {
    document.getElementById(idPeriode).textContent = `Periode: ${getLabelPeriode(filterBulan, filterTahun)}`;
  }

  const tersaring = ambilDataTersaring({ sumberKas, filterBulan, filterTahun, filterTipe, kataCari });

  const tabelBody = document.getElementById(idTabel);
  tabelBody.innerHTML = "";

  if (tersaring.length === 0) {
    tabelBody.innerHTML = `
      <tr>
        <td colspan="4" class="py-10 px-4 text-center text-slate-400">
          <div class="flex flex-col items-center gap-1.5">
            <i data-lucide="inbox" class="w-7 h-7 text-slate-300"></i>
            <p class="text-xs font-semibold text-slate-600">Tidak ada catatan transaksi pada filter ini</p>
          </div>
        </td>
      </tr>
    `;
    return;
  }

  tersaring.forEach((item) => {
    const baris = document.createElement("tr");
    baris.className = "hover:bg-indigo-50/40 transition divide-x divide-slate-200/70";

    const isMasuk = item.tipe === "masuk";
    const ikonTipe = isMasuk
      ? `<span class="inline-flex items-center justify-center w-7 h-7 rounded-xl bg-emerald-100 text-emerald-700 shrink-0"><i data-lucide="arrow-down-left" class="w-4 h-4"></i></span>`
      : `<span class="inline-flex items-center justify-center w-7 h-7 rounded-xl bg-rose-100 text-rose-700 shrink-0"><i data-lucide="arrow-up-right" class="w-4 h-4"></i></span>`;

    const nominalFormatted = isMasuk
      ? `<span class="font-bold text-emerald-700">+ ${formatRupiah(item.nominal)}</span>`
      : `<span class="font-bold text-rose-700">- ${formatRupiah(item.nominal)}</span>`;

    let tombolNota = `<span class="inline-block text-xs text-slate-400 bg-slate-100 px-2.5 py-1 rounded-xl">Tidak ada</span>`;
    if (item.nota_url) {
      const isPdf = item.nota_url.toLowerCase().endsWith(".pdf");
      if (isPdf) {
        tombolNota = `<a href="${escapeHtml(item.nota_url)}" target="_blank" class="inline-flex items-center gap-1 text-xs font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 px-3 py-1 rounded-xl transition"><i data-lucide="file-text" class="w-3.5 h-3.5"></i> PDF</a>`;
      } else {
        tombolNota = `<button type="button" onclick="bukaModalNota('${escapeHtml(item.nota_url)}')" class="inline-flex items-center gap-1 text-xs font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 px-3 py-1 rounded-xl transition"><i data-lucide="image" class="w-3.5 h-3.5"></i> Lihat Nota</button>`;
      }
    }

    const tombolAksiKelola = bolehKelola
      ? `
        <button type="button" onclick="bukaModalEdit(${item.id}, '${sumberKas}')" class="ml-1.5 inline-flex items-center justify-center p-1.5 text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-xl transition" title="Edit transaksi">
          <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
        </button>
        <button type="button" onclick="hapusTransaksi(${item.id}, '${sumberKas}')" class="ml-1 inline-flex items-center justify-center p-1.5 text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-xl transition" title="Hapus transaksi">
          <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
        </button>
      `
      : "";

    baris.innerHTML = `
      <td class="py-3 px-4 whitespace-nowrap text-xs font-semibold text-slate-600">
        ${formatTanggalIndo(item.tanggal)}
      </td>
      <td class="py-3 px-4">
        <div class="flex items-center gap-3">
          ${ikonTipe}
          <span class="font-medium text-slate-800">${escapeHtml(item.keterangan)}</span>
        </div>
      </td>
      <td class="py-3 px-4 whitespace-nowrap text-right">
        ${nominalFormatted}
      </td>
      <td class="py-3 px-4 whitespace-nowrap text-center">
        <div class="inline-flex items-center justify-center">
          ${tombolNota}
          ${tombolAksiKelola}
        </div>
      </td>
    `;

    tabelBody.appendChild(baris);
  });
}

function renderSeluruhTampilan() {
  if (roleAktif === "viewer") {
    renderBlokKas({
      sumberKas: "bendahara",
      idSaldo: "v-bendahara-saldo",
      idMasuk: "v-bendahara-masuk",
      idKeluar: "v-bendahara-keluar",
      idPeriode: "v-bendahara-periode",
      idTabel: "tabel-v-bendahara",
      filterBulan: bulanViewer,
      filterTahun: tahunViewer,
      filterTipe: filterVBendahara,
      kataCari: cariVBendahara,
      bolehKelola: false
    });

    renderGrafikBulanan({
      canvasId: "chart-v-bendahara",
      subjudulId: "v-bendahara-chart-subjudul",
      sumberKas: "bendahara",
      filterBulan: bulanViewer,
      filterTahun: tahunViewer
    });

    renderBlokKas({
      sumberKas: "admin",
      idSaldo: "v-admin-saldo",
      idMasuk: "v-admin-masuk",
      idKeluar: "v-admin-keluar",
      idPeriode: "v-admin-periode",
      idTabel: "tabel-v-admin",
      filterBulan: bulanViewer,
      filterTahun: tahunViewer,
      filterTipe: filterVAdmin,
      kataCari: cariVAdmin,
      bolehKelola: false
    });

    renderGrafikBulanan({
      canvasId: "chart-v-admin",
      subjudulId: "v-admin-chart-subjudul",
      sumberKas: "admin",
      filterBulan: bulanViewer,
      filterTahun: tahunViewer
    });
  } else {
    const bolehKelola =
      (roleAktif === "bendahara" && tabKasAktif === "bendahara") ||
      (roleAktif === "admin" && tabKasAktif === "admin");

    renderBlokKas({
      sumberKas: tabKasAktif,
      idSaldo: "single-total-saldo",
      idMasuk: "single-total-masuk",
      idKeluar: "single-total-keluar",
      idPeriode: "single-periode-info",
      idTabel: "tabel-transaksi",
      filterBulan: bulanSingle,
      filterTahun: tahunSingle,
      filterTipe: filterSingle,
      kataCari: cariSingle,
      bolehKelola
    });

    renderGrafikBulanan({
      canvasId: "chart-single",
      subjudulId: "single-chart-subjudul",
      sumberKas: tabKasAktif,
      filterBulan: bulanSingle,
      filterTahun: tahunSingle
    });
  }

  if (window.lucide) lucide.createIcons();
}

// ==========================================
// EKSPOR LAPORAN KE EXCEL (.XLSX) & PDF (.PDF)
// ==========================================
function ambilParameterLaporan(sumberKas) {
  if (roleAktif === "viewer") {
    return {
      sumberKas,
      filterBulan: bulanViewer,
      filterTahun: tahunViewer,
      filterTipe: sumberKas === "bendahara" ? filterVBendahara : filterVAdmin,
      kataCari: sumberKas === "bendahara" ? cariVBendahara : cariVAdmin
    };
  }
  return {
    sumberKas: tabKasAktif,
    filterBulan: bulanSingle,
    filterTahun: tahunSingle,
    filterTipe: filterSingle,
    kataCari: cariSingle
  };
}

function eksporKeExcel(sumberKasTarget) {
  const params = ambilParameterLaporan(sumberKasTarget);
  const dataEkspor = ambilDataTersaring(params);

  if (dataEkspor.length === 0) {
    tampilkanToast("Tidak ada data transaksi untuk diekspor.", true);
    return;
  }

  let totalMasuk = 0;
  let totalKeluar = 0;

  const barisExcel = dataEkspor.map((item, index) => {
    const nom = Number(item.nominal);
    if (item.tipe === "masuk") totalMasuk += nom;
    else totalKeluar += nom;

    return {
      "No": index + 1,
      "Tanggal": item.tanggal,
      "Keterangan": item.keterangan,
      "Tipe": item.tipe === "masuk" ? "Pemasukan" : "Pengeluaran",
      "Pemasukan (Rp)": item.tipe === "masuk" ? nom : 0,
      "Pengeluaran (Rp)": item.tipe === "keluar" ? nom : 0,
      "Bukti Nota": item.nota_url || "-"
    };
  });

  barisExcel.push({});
  barisExcel.push({
    "No": "",
    "Tanggal": "",
    "Keterangan": "TOTAL KESELURUHAN",
    "Tipe": "",
    "Pemasukan (Rp)": totalMasuk,
    "Pengeluaran (Rp)": totalKeluar,
    "Bukti Nota": `Saldo Akhir: ${formatRupiah(totalMasuk - totalKeluar)}`
  });

  const worksheet = XLSX.utils.json_to_sheet(barisExcel);
  worksheet["!cols"] = [
    { wch: 5 },
    { wch: 14 },
    { wch: 42 },
    { wch: 14 },
    { wch: 18 },
    { wch: 18 },
    { wch: 35 }
  ];

  const workbook = XLSX.utils.book_new();
  const namaBuku = params.sumberKas === "admin" ? "Kas_Admin" : "Kas_Bendahara";
  XLSX.utils.book_append_sheet(workbook, worksheet, namaBuku);

  const labelPeriode = getLabelPeriode(params.filterBulan, params.filterTahun).replace(/\s+/g, "_");
  XLSX.writeFile(workbook, `Laporan_${namaBuku}_${labelPeriode}.xlsx`);
  tampilkanToast("Laporan Excel (.xlsx) berhasil diunduh!");
}

function eksporKePDF(sumberKasTarget) {
  const params = ambilParameterLaporan(sumberKasTarget);
  const dataEkspor = ambilDataTersaring(params);

  if (dataEkspor.length === 0) {
    tampilkanToast("Tidak ada data transaksi untuk diekspor.", true);
    return;
  }

  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();

  const namaBuku = params.sumberKas === "admin" ? "Kas Admin" : "Kas Bendahara";
  const labelPeriode = getLabelPeriode(params.filterBulan, params.filterTahun);
  const tanggalCetak = new Date().toLocaleDateString("id-ID", {
    day: "numeric", month: "long", year: "numeric"
  });

  let totalMasuk = 0;
  let totalKeluar = 0;

  const rows = dataEkspor.map((item, idx) => {
    const nom = Number(item.nominal);
    if (item.tipe === "masuk") totalMasuk += nom;
    else totalKeluar += nom;

    return [
      idx + 1,
      formatTanggalIndo(item.tanggal),
      item.keterangan,
      item.tipe === "masuk" ? "Masuk" : "Keluar",
      (item.tipe === "masuk" ? "+ " : "- ") + formatRupiah(nom)
    ];
  });

  const saldoAkhir = totalMasuk - totalKeluar;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.setTextColor(30, 58, 138);
  doc.text("LAPORAN ARUS KEUANGAN TKJ SAKTI", 14, 18);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  doc.text(`Buku Kas : ${namaBuku}`, 14, 25);
  doc.text(`Periode   : ${labelPeriode}`, 14, 30);
  doc.text(`Dicetak   : ${tanggalCetak}`, 14, 35);

  doc.setFillColor(241, 245, 249);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(14, 40, 182, 16, 2, 2, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(22, 101, 52);
  doc.text(`Pemasukan: ${formatRupiah(totalMasuk)}`, 18, 49);

  doc.setTextColor(159, 18, 57);
  doc.text(`Pengeluaran: ${formatRupiah(totalKeluar)}`, 78, 49);

  doc.setTextColor(30, 58, 138);
  doc.text(`Saldo Akhir: ${formatRupiah(saldoAkhir)}`, 140, 49);

  doc.autoTable({
    startY: 61,
    head: [["No", "Tanggal", "Keterangan", "Tipe", "Nominal"]],
    body: rows,
    theme: "grid",
    headStyles: {
      fillColor: [67, 56, 202],
      textColor: 255,
      fontStyle: "bold",
      fontSize: 9
    },
    bodyStyles: {
      fontSize: 8.5,
      textColor: [30, 41, 59]
    },
    columnStyles: {
      0: { halign: "center", cellWidth: 12 },
      1: { cellWidth: 28 },
      2: { cellWidth: "auto" },
      3: { halign: "center", cellWidth: 20 },
      4: { halign: "right", cellWidth: 36, fontStyle: "bold" }
    }
  });

  let finalY = doc.lastAutoTable.finalY + 14;
  if (finalY > 250) {
    doc.addPage();
    finalY = 20;
  }

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(51, 65, 85);
  doc.text("Mengetahui,", 140, finalY);
  doc.text(`Penanggung Jawab ${namaBuku}`, 140, finalY + 5);
  doc.text("( ........................................ )", 140, finalY + 26);

  const filePeriode = labelPeriode.replace(/\s+/g, "_");
  const fileBuku = namaBuku.replace(/\s+/g, "_");
  doc.save(`Laporan_${fileBuku}_${filePeriode}.pdf`);
  tampilkanToast("Laporan PDF (.pdf) berhasil diunduh!");
}

// Event Listener Tombol Ekspor
document.getElementById("btn-export-excel-single").addEventListener("click", () => eksporKeExcel(tabKasAktif));
document.getElementById("btn-export-pdf-single").addEventListener("click", () => eksporKePDF(tabKasAktif));
document.getElementById("btn-export-excel-v-bendahara").addEventListener("click", () => eksporKeExcel("bendahara"));
document.getElementById("btn-export-pdf-v-bendahara").addEventListener("click", () => eksporKePDF("bendahara"));
document.getElementById("btn-export-excel-v-admin").addEventListener("click", () => eksporKeExcel("admin"));
document.getElementById("btn-export-pdf-v-admin").addEventListener("click", () => eksporKePDF("admin"));

// ==========================================
// EDIT TRANSAKSI (MODAL & UPDATE SUPABASE)
// ==========================================
function setEditTipeUI(tipeDipilih) {
  document.getElementById("edit-tipe").value = tipeDipilih;
  document.querySelectorAll(".edit-tipe-btn").forEach((b) => {
    const isSelected = b.dataset.editTipe === tipeDipilih;
    if (isSelected && tipeDipilih === "masuk") {
      b.className = "edit-tipe-btn flex items-center justify-center gap-1.5 py-2 px-3 rounded-2xl text-xs font-bold border-2 border-emerald-600 bg-emerald-50 text-emerald-700 transition";
    } else if (isSelected && tipeDipilih === "keluar") {
      b.className = "edit-tipe-btn flex items-center justify-center gap-1.5 py-2 px-3 rounded-2xl text-xs font-bold border-2 border-rose-600 bg-rose-50 text-rose-700 transition";
    } else {
      b.className = "edit-tipe-btn flex items-center justify-center gap-1.5 py-2 px-3 rounded-2xl text-xs font-semibold border border-slate-300 bg-white text-slate-600 hover:bg-slate-50 transition";
    }
  });
}

document.querySelectorAll(".edit-tipe-btn").forEach((btn) => {
  btn.addEventListener("click", () => setEditTipeUI(btn.dataset.editTipe));
});

window.bukaModalEdit = function (id, sumberKas) {
  const diizinkan =
    (roleAktif === "bendahara" && sumberKas === "bendahara") ||
    (roleAktif === "admin" && sumberKas === "admin");
  if (!diizinkan) return;

  const item = semuaTransaksi.find((t) => t.id === id);
  if (!item) return;

  document.getElementById("edit-id").value = item.id;
  document.getElementById("edit-sumber-kas").value = sumberKas;
  document.getElementById("edit-tanggal").value = item.tanggal;
  document.getElementById("edit-nominal").value = item.nominal;
  document.getElementById("edit-keterangan").value = item.keterangan;
  document.getElementById("edit-nota-baru").value = "";

  setEditTipeUI(item.tipe);

  notaLamaUrl = item.nota_url || null;
  hapusNotaLama = false;

  const notaLamaBox = document.getElementById("edit-nota-lama-box");
  const notaLamaLink = document.getElementById("edit-nota-lama-link");
  if (notaLamaUrl) {
    notaLamaLink.href = notaLamaUrl;
    notaLamaBox.classList.remove("hidden");
  } else {
    notaLamaBox.classList.add("hidden");
  }

  document.getElementById("modal-edit").classList.remove("hidden");
  if (window.lucide) lucide.createIcons();
};

document.getElementById("btn-hapus-nota-lama").addEventListener("click", () => {
  hapusNotaLama = true;
  document.getElementById("edit-nota-lama-box").classList.add("hidden");
  tampilkanToast("Nota lama ditandai untuk dihapus saat disimpan.");
});

function tutupModalEdit() {
  document.getElementById("modal-edit").classList.add("hidden");
}

document.getElementById("tutup-modal-edit").addEventListener("click", tutupModalEdit);
document.getElementById("batal-modal-edit").addEventListener("click", tutupModalEdit);

document.getElementById("form-edit-transaksi").addEventListener("submit", async function (e) {
  e.preventDefault();

  const id = Number(document.getElementById("edit-id").value);
  const sumberKas = document.getElementById("edit-sumber-kas").value;
  const tanggal = document.getElementById("edit-tanggal").value;
  const tipe = document.getElementById("edit-tipe").value;
  const nominal = parseInt(document.getElementById("edit-nominal").value, 10);
  const keterangan = document.getElementById("edit-keterangan").value.trim();
  const fileBaruInput = document.getElementById("edit-nota-baru");

  const btnSubmit = this.querySelector('button[type="submit"]');
  const teksAsli = btnSubmit.innerHTML;
  btnSubmit.disabled = true;
  btnSubmit.innerHTML = `<i data-lucide="loader-2" class="w-3.5 h-3.5 animate-spin"></i><span>Menyimpan...</span>`;
  if (window.lucide) lucide.createIcons();

  try {
    let finalNotaUrl = hapusNotaLama ? null : notaLamaUrl;

    if (fileBaruInput.files.length > 0) {
      const file = fileBaruInput.files[0];
      const namaBersih = file.name.replace(/[^a-zA-Z0-9.-]/g, "_");
      const pathFile = `${sumberKas}_${Date.now()}_${namaBersih}`;

      const { error: uploadError } = await supabaseClient.storage
        .from("bukti-nota")
        .upload(pathFile, file);

      if (uploadError) throw new Error("Gagal mengunggah nota baru: " + uploadError.message);

      const { data: urlData } = supabaseClient.storage
        .from("bukti-nota")
        .getPublicUrl(pathFile);

      finalNotaUrl = urlData.publicUrl;
    }

    const { error: updateError } = await supabaseClient
      .from("transaksi")
      .update({
        tanggal,
        tipe,
        nominal,
        keterangan,
        nota_url: finalNotaUrl
      })
      .eq("id", id);

    if (updateError) throw new Error("Gagal memperbarui data: " + updateError.message);

    tutupModalEdit();
    tampilkanToast("Perubahan transaksi berhasil disimpan!");
    await muatDataTransaksi();
  } catch (err) {
    console.error(err);
    tampilkanToast(err.message, true);
  } finally {
    btnSubmit.disabled = false;
    btnSubmit.innerHTML = teksAsli;
    if (window.lucide) lucide.createIcons();
  }
});

// ==========================================
// HAPUS & TAMBAH TRANSAKSI
// ==========================================
window.hapusTransaksi = async function (id, sumberKas) {
  const diizinkan =
    (roleAktif === "bendahara" && sumberKas === "bendahara") ||
    (roleAktif === "admin" && sumberKas === "admin");

  if (!diizinkan) return;
  if (!confirm("Yakin ingin menghapus catatan transaksi ini?")) return;

  const { error } = await supabaseClient
    .from("transaksi")
    .delete()
    .eq("id", id);

  if (error) {
    tampilkanToast("Gagal menghapus transaksi: " + error.message, true);
    return;
  }

  tampilkanToast("Transaksi berhasil dihapus");
  await muatDataTransaksi();
};

document.querySelectorAll(".tipe-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    const tipeDipilih = btn.dataset.tipe;
    document.getElementById("tipe").value = tipeDipilih;

    document.querySelectorAll(".tipe-btn").forEach((b) => {
      b.className = "tipe-btn flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-2xl text-xs font-semibold border border-slate-300 bg-white text-slate-600 hover:bg-slate-50 transition";
    });

    if (tipeDipilih === "masuk") {
      btn.className = "tipe-btn flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-2xl text-xs font-bold border-2 border-emerald-600 bg-emerald-50 text-emerald-700 transition";
    } else {
      btn.className = "tipe-btn flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-2xl text-xs font-bold border-2 border-rose-600 bg-rose-50 text-rose-700 transition";
    }
  });
});

// Logika Dropzone Bukti Nota
const fileInputNota = document.getElementById("nota");
const dropzoneNota = document.getElementById("dropzone-nota");
const dropzonePlaceholder = document.getElementById("dropzone-placeholder");
const dropzonePreview = document.getElementById("dropzone-preview");

function updateTampilanDropzone() {
  if (fileInputNota.files.length > 0) {
    const file = fileInputNota.files[0];
    document.getElementById("nama-file-nota").textContent = file.name;
    document.getElementById("ukuran-file-nota").textContent = formatUkuranFile(file.size);
    dropzonePlaceholder.classList.add("hidden");
    dropzonePreview.classList.remove("hidden");
  } else {
    dropzonePlaceholder.classList.remove("hidden");
    dropzonePreview.classList.add("hidden");
  }
}

dropzoneNota.addEventListener("click", (e) => {
  if (!e.target.closest("#hapus-file-nota")) fileInputNota.click();
});
fileInputNota.addEventListener("change", updateTampilanDropzone);
dropzoneNota.addEventListener("dragover", (e) => {
  e.preventDefault();
  dropzoneNota.classList.add("border-indigo-600", "bg-indigo-100/70");
});
dropzoneNota.addEventListener("dragleave", () => {
  dropzoneNota.classList.remove("border-indigo-600", "bg-indigo-100/70");
});
dropzoneNota.addEventListener("drop", (e) => {
  e.preventDefault();
  dropzoneNota.classList.remove("border-indigo-600", "bg-indigo-100/70");
  if (e.dataTransfer.files.length > 0) {
    fileInputNota.files = e.dataTransfer.files;
    updateTampilanDropzone();
  }
});
document.getElementById("hapus-file-nota").addEventListener("click", (e) => {
  e.stopPropagation();
  fileInputNota.value = "";
  updateTampilanDropzone();
});

// Modal Pratinjau Nota
window.bukaModalNota = function (url) {
  document.getElementById("gambar-nota-preview").src = url;
  document.getElementById("modal-nota").classList.remove("hidden");
};
document.getElementById("tutup-modal").addEventListener("click", () => {
  document.getElementById("modal-nota").classList.add("hidden");
});
document.getElementById("modal-nota").addEventListener("click", (e) => {
  if (e.target.id === "modal-nota") document.getElementById("modal-nota").classList.add("hidden");
});

// Simpan Transaksi Baru
document.getElementById("form-transaksi").addEventListener("submit", async function (e) {
  e.preventDefault();
  if (roleAktif === "viewer") return;

  const sumberKasTarget = roleAktif === "admin" ? "admin" : "bendahara";
  if (roleAktif === "admin" && tabKasAktif !== "admin") return;

  const btnSubmit = this.querySelector('button[type="submit"]');
  const teksAsliBtn = btnSubmit.innerHTML;
  btnSubmit.disabled = true;
  btnSubmit.innerHTML = `<i data-lucide="loader-2" class="w-4 h-4 animate-spin"></i><span>Menyimpan...</span>`;
  if (window.lucide) lucide.createIcons();

  try {
    const tanggal = document.getElementById("tanggal").value;
    const tipe = document.getElementById("tipe").value;
    const nominal = parseInt(document.getElementById("nominal").value, 10);
    const keterangan = document.getElementById("keterangan").value.trim();

    let notaUrl = null;

    if (fileInputNota.files.length > 0) {
      const file = fileInputNota.files[0];
      const namaBersih = file.name.replace(/[^a-zA-Z0-9.-]/g, "_");
      const pathFile = `${sumberKasTarget}_${Date.now()}_${namaBersih}`;

      const { error: uploadError } = await supabaseClient.storage
        .from("bukti-nota")
        .upload(pathFile, file);

      if (uploadError) throw new Error("Gagal mengunggah nota: " + uploadError.message);

      const { data: urlData } = supabaseClient.storage
        .from("bukti-nota")
        .getPublicUrl(pathFile);

      notaUrl = urlData.publicUrl;
    }

    const { error: insertError } = await supabaseClient
      .from("transaksi")
      .insert([{
        tanggal,
        tipe,
        nominal,
        keterangan,
        nota_url: notaUrl,
        sumber_kas: sumberKasTarget
      }]);

    if (insertError) throw new Error("Gagal menyimpan data: " + insertError.message);

    this.reset();
    fileInputNota.value = "";
    updateTampilanDropzone();
    document.getElementById("tanggal").valueAsDate = new Date();
    tampilkanToast(`Transaksi berhasil dicatat ke Kas ${sumberKasTarget === "admin" ? "Admin" : "Bendahara"}!`);
    await muatDataTransaksi();
  } catch (err) {
    console.error(err);
    tampilkanToast(err.message, true);
  } finally {
    btnSubmit.disabled = false;
    btnSubmit.innerHTML = teksAsliBtn;
    if (window.lucide) lucide.createIcons();
  }
});

// ==========================================
// EVENT LISTENER FILTER & PENCARIAN
// ==========================================
document.getElementById("filter-bulan-single").addEventListener("change", (e) => {
  bulanSingle = e.target.value;
  renderSeluruhTampilan();
});
document.getElementById("filter-tahun-single").addEventListener("change", (e) => {
  tahunSingle = e.target.value;
  renderSeluruhTampilan();
});

document.getElementById("filter-bulan-viewer").addEventListener("change", (e) => {
  bulanViewer = e.target.value;
  renderSeluruhTampilan();
});
document.getElementById("filter-tahun-viewer").addEventListener("change", (e) => {
  tahunViewer = e.target.value;
  renderSeluruhTampilan();
});

document.querySelectorAll(".filter-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".filter-btn").forEach((b) => {
      b.className = "filter-btn text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 px-2.5 py-0.5 rounded-lg transition";
    });
    btn.className = "filter-btn bg-indigo-600 text-white px-2.5 py-0.5 rounded-lg transition";
    filterSingle = btn.dataset.filter;
    renderSeluruhTampilan();
  });
});
document.getElementById("cari-transaksi").addEventListener("input", (e) => {
  cariSingle = e.target.value;
  renderSeluruhTampilan();
});

document.querySelectorAll(".filter-v-bendahara").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".filter-v-bendahara").forEach((b) => {
      b.className = "filter-v-bendahara text-slate-700 hover:bg-indigo-50 px-2.5 py-1 rounded-lg transition";
    });
    btn.className = "filter-v-bendahara bg-indigo-600 text-white px-2.5 py-1 rounded-lg transition";
    filterVBendahara = btn.dataset.filter;
    renderSeluruhTampilan();
  });
});
document.getElementById("cari-v-bendahara").addEventListener("input", (e) => {
  cariVBendahara = e.target.value;
  renderSeluruhTampilan();
});

document.querySelectorAll(".filter-v-admin").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".filter-v-admin").forEach((b) => {
      b.className = "filter-v-admin text-slate-700 hover:bg-indigo-50 px-2.5 py-1 rounded-lg transition";
    });
    btn.className = "filter-v-admin bg-indigo-600 text-white px-2.5 py-1 rounded-lg transition";
    filterVAdmin = btn.dataset.filter;
    renderSeluruhTampilan();
  });
});
document.getElementById("cari-v-admin").addEventListener("input", (e) => {
  cariVAdmin = e.target.value;
  renderSeluruhTampilan();
});

// Inisialisasi Aplikasi
document.getElementById("tanggal").valueAsDate = new Date();
inisialisasiAuth();