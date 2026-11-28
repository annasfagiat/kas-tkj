// Data contoh awal (akan diganti dengan database Supabase di Fase 2)
let daftarTransaksi = [
  {
    tanggal: "2026-11-20",
    tipe: "keluar",
    nominal: 185000,
    keterangan: "Pembelian konektor RJ45 & kabel UTP untuk praktik lab",
    nota: null
  },
  {
    tanggal: "2026-11-15",
    tipe: "masuk",
    nominal: 650000,
    keterangan: "Setoran uang kas bulanan angkatan TKJ",
    nota: null
  },
  {
    tanggal: "2026-11-01",
    tipe: "masuk",
    nominal: 1500000,
    keterangan: "Saldo awal kas kepengurusan jurusan TKJ",
    nota: null
  }
];

let filterAktif = "semua";
let kataKunci = "";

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

function tampilkanToast(pesan) {
  const toast = document.getElementById("toast");
  document.getElementById("toast-pesan").textContent = pesan;
  toast.classList.remove("translate-y-20", "opacity-0");
  setTimeout(() => {
    toast.classList.add("translate-y-20", "opacity-0");
  }, 3000);
}

function renderDashboard() {
  const tabelBody = document.getElementById("tabel-transaksi");
  tabelBody.innerHTML = "";

  let totalMasuk = 0;
  let totalKeluar = 0;

  // Hitung total keseluruhan saldo (tidak terpengaruh filter tampilan)
  daftarTransaksi.forEach((item) => {
    if (item.tipe === "masuk") totalMasuk += item.nominal;
    else totalKeluar += item.nominal;
  });

  document.getElementById("total-masuk").textContent = formatRupiah(totalMasuk);
  document.getElementById("total-keluar").textContent = formatRupiah(totalKeluar);
  document.getElementById("total-saldo").textContent = formatRupiah(totalMasuk - totalKeluar);

  // Saring transaksi sesuai filter dan kolom pencarian
  const transaksiTersaring = daftarTransaksi.filter((item) => {
    const cocokTipe = filterAktif === "semua" || item.tipe === filterAktif;
    const cocokKata = item.keterangan.toLowerCase().includes(kataKunci.toLowerCase());
    return cocokTipe && cocokKata;
  });

  if (transaksiTersaring.length === 0) {
    tabelBody.innerHTML = `
      <tr>
        <td colspan="4" class="py-12 px-4 text-center text-slate-400">
          <div class="flex flex-col items-center gap-2">
            <i data-lucide="inbox" class="w-8 h-8 text-slate-300"></i>
            <p class="text-sm font-medium text-slate-500">Tidak ada transaksi yang sesuai</p>
            <p class="text-xs">Coba ubah filter atau kata kunci pencarian Anda</p>
          </div>
        </td>
      </tr>
    `;
    if (window.lucide) lucide.createIcons();
    return;
  }

  transaksiTersaring.forEach((item) => {
    const baris = document.createElement("tr");
    baris.className = "hover:bg-slate-50/90 transition";

    const isMasuk = item.tipe === "masuk";
    const ikonTipe = isMasuk
      ? `<span class="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 shrink-0"><i data-lucide="arrow-down-left" class="w-4 h-4"></i></span>`
      : `<span class="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-rose-50 text-rose-600 shrink-0"><i data-lucide="arrow-up-right" class="w-4 h-4"></i></span>`;

    const nominalFormatted = isMasuk
      ? `<span class="font-bold text-emerald-600">+ ${formatRupiah(item.nominal)}</span>`
      : `<span class="font-bold text-rose-600">- ${formatRupiah(item.nominal)}</span>`;

    let tombolNota = `<span class="text-xs text-slate-300">Tidak ada</span>`;
    if (item.nota) {
      if (item.nota.isPdf) {
        tombolNota = `<a href="${item.nota.url}" target="_blank" class="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 bg-indigo-50 hover:bg-indigo-100 px-2.5 py-1 rounded-lg transition"><i data-lucide="file-text" class="w-3.5 h-3.5"></i> PDF</a>`;
      } else {
        tombolNota = `<button type="button" onclick="bukaModalNota('${item.nota.url}')" class="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 bg-indigo-50 hover:bg-indigo-100 px-2.5 py-1 rounded-lg transition"><i data-lucide="image" class="w-3.5 h-3.5"></i> Lihat</button>`;
      }
    }

    baris.innerHTML = `
      <td class="py-3.5 px-5 whitespace-nowrap text-xs font-medium text-slate-500">
        ${formatTanggalIndo(item.tanggal)}
      </td>
      <td class="py-3.5 px-5">
        <div class="flex items-center gap-3">
          ${ikonTipe}
          <span class="font-medium text-slate-800">${item.keterangan}</span>
        </div>
      </td>
      <td class="py-3.5 px-5 whitespace-nowrap text-right">
        ${nominalFormatted}
      </td>
      <td class="py-3.5 px-5 whitespace-nowrap text-center">
        ${tombolNota}
      </td>
    `;

    tabelBody.appendChild(baris);
  });

  if (window.lucide) lucide.createIcons();
}

// Modal pratinjau gambar nota
window.bukaModalNota = function (url) {
  document.getElementById("gambar-nota-preview").src = url;
  document.getElementById("modal-nota").classList.remove("hidden");
};

document.getElementById("tutup-modal").addEventListener("click", () => {
  document.getElementById("modal-nota").classList.add("hidden");
});

document.getElementById("modal-nota").addEventListener("click", (e) => {
  if (e.target.id === "modal-nota") {
    document.getElementById("modal-nota").classList.add("hidden");
  }
});

// Event listener form transaksi baru
document.getElementById("form-transaksi").addEventListener("submit", function (e) {
  e.preventDefault();

  const tanggal = document.getElementById("tanggal").value;
  const tipe = document.getElementById("tipe").value;
  const nominal = parseInt(document.getElementById("nominal").value, 10);
  const keterangan = document.getElementById("keterangan").value.trim();
  const fileInput = document.getElementById("nota");

  let nota = null;
  if (fileInput.files.length > 0) {
    const file = fileInput.files[0];
    nota = {
      url: URL.createObjectURL(file),
      isPdf: file.type === "application/pdf"
    };
  }

  daftarTransaksi.unshift({ tanggal, tipe, nominal, keterangan, nota });
  renderDashboard();
  this.reset();
  document.getElementById("tanggal").valueAsDate = new Date();
  tampilkanToast("Transaksi baru berhasil dicatat!");
});

// Event listener tombol filter (Semua / Masuk / Keluar)
document.querySelectorAll(".filter-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".filter-btn").forEach((b) => {
      b.classList.remove("bg-white", "text-slate-900", "shadow-sm");
      b.classList.add("text-slate-600");
    });
    btn.classList.add("bg-white", "text-slate-900", "shadow-sm");
    btn.classList.remove("text-slate-600");

    filterAktif = btn.dataset.filter;
    renderDashboard();
  });
});

// Event listener pencarian real-time
document.getElementById("cari-transaksi").addEventListener("input", (e) => {
  kataKunci = e.target.value;
  renderDashboard();
});

// Event listener simulasi 3 role pengguna
document.getElementById("role-switcher").addEventListener("change", (e) => {
  const role = e.target.value;
  const panelForm = document.getElementById("panel-form");
  const panelTabel = document.getElementById("panel-tabel");
  const bannerViewer = document.getElementById("banner-viewer");

  if (role === "viewer") {
    panelForm.classList.add("hidden");
    panelTabel.classList.remove("lg:col-span-8");
    panelTabel.classList.add("lg:col-span-12");
    bannerViewer.classList.remove("hidden");
  } else {
    panelForm.classList.remove("hidden");
    panelTabel.classList.remove("lg:col-span-12");
    panelTabel.classList.add("lg:col-span-8");
    bannerViewer.classList.add("hidden");
  }
});

// Set tanggal hari ini secara otomatis & render awal
document.getElementById("tanggal").valueAsDate = new Date();
renderDashboard();