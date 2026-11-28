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
let daftarTransaksi = [];
let filterAktif = "semua";
let kataKunci = "";
let roleAktif = "bendahara";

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

function tampilkanToast(pesan, isError = false) {
  const toast = document.getElementById("toast");
  const pesanEl = document.getElementById("toast-pesan");
  if (!toast || !pesanEl) return;

  pesanEl.textContent = pesan;

  // Tangani elemen ikon baik sebelum maupun sesudah diubah Lucide menjadi <svg>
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
// AMBIL DATA DARI DATABASE SUPABASE (READ)
// ==========================================
async function muatDataTransaksi() {
  const tabelBody = document.getElementById("tabel-transaksi");
  tabelBody.innerHTML = `
    <tr>
      <td colspan="4" class="py-12 px-4 text-center text-slate-500">
        <div class="flex flex-col items-center gap-2">
          <i data-lucide="loader-2" class="w-7 h-7 text-blue-600 animate-spin"></i>
          <p class="text-xs font-semibold">Memuat data kas dari database...</p>
        </div>
      </td>
    </tr>
  `;
  if (window.lucide) lucide.createIcons();

  try {
    const { data, error } = await supabaseClient
      .from("transaksi")
      .select("*")
      .order("id", { ascending: false });

    if (error) throw error;

    // Urutkan berdasarkan tanggal terbaru di sisi browser
    daftarTransaksi = (data || []).sort((a, b) => new Date(b.tanggal) - new Date(a.tanggal));
    renderDashboard();
  } catch (err) {
    console.error("Detail error muat data:", err);
    tampilkanToast("Gagal memuat data dari database", true);
    tabelBody.innerHTML = `
      <tr>
        <td colspan="4" class="py-10 px-4 text-center text-rose-600 text-xs space-y-1">
          <p class="font-bold">Gagal memuat data dari Supabase</p>
          <p class="text-slate-600">Kode: ${err.code || "-"} | Pesan: ${err.message || "Tidak diketahui"}</p>
          ${err.details ? `<p class="text-slate-500">Detail: ${err.details}</p>` : ""}
        </td>
      </tr>
    `;
  }
}

function renderDashboard() {
  const tabelBody = document.getElementById("tabel-transaksi");
  tabelBody.innerHTML = "";

  let totalMasuk = 0;
  let totalKeluar = 0;

  daftarTransaksi.forEach((item) => {
    if (item.tipe === "masuk") totalMasuk += Number(item.nominal);
    else totalKeluar += Number(item.nominal);
  });

  document.getElementById("total-masuk").textContent = formatRupiah(totalMasuk);
  document.getElementById("total-keluar").textContent = formatRupiah(totalKeluar);
  document.getElementById("total-saldo").textContent = formatRupiah(totalMasuk - totalKeluar);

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
            <p class="text-sm font-semibold text-slate-600">Belum ada data transaksi</p>
            <p class="text-xs">Silakan catat transaksi baru atau ubah filter pencarian</p>
          </div>
        </td>
      </tr>
    `;
    if (window.lucide) lucide.createIcons();
    return;
  }

  transaksiTersaring.forEach((item) => {
    const baris = document.createElement("tr");
    baris.className = "hover:bg-blue-50/50 transition divide-x divide-slate-200";

    const isMasuk = item.tipe === "masuk";
    const ikonTipe = isMasuk
      ? `<span class="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-emerald-100 border border-emerald-300 text-emerald-700 shrink-0"><i data-lucide="arrow-down-left" class="w-4 h-4"></i></span>`
      : `<span class="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-rose-100 border border-rose-300 text-rose-700 shrink-0"><i data-lucide="arrow-up-right" class="w-4 h-4"></i></span>`;

    const nominalFormatted = isMasuk
      ? `<span class="font-bold text-emerald-700">+ ${formatRupiah(item.nominal)}</span>`
      : `<span class="font-bold text-rose-700">- ${formatRupiah(item.nominal)}</span>`;

    let tombolNota = `<span class="inline-block text-xs text-slate-400 bg-slate-100 border border-slate-200 px-2.5 py-1 rounded-lg">Tidak ada</span>`;
    if (item.nota_url) {
      const isPdf = item.nota_url.toLowerCase().endsWith(".pdf");
      if (isPdf) {
        tombolNota = `<a href="${item.nota_url}" target="_blank" class="inline-flex items-center gap-1 text-xs font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-300 px-3 py-1 rounded-lg transition"><i data-lucide="file-text" class="w-3.5 h-3.5"></i> PDF</a>`;
      } else {
        tombolNota = `<button type="button" onclick="bukaModalNota('${item.nota_url}')" class="inline-flex items-center gap-1 text-xs font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-300 px-3 py-1 rounded-lg transition"><i data-lucide="image" class="w-3.5 h-3.5"></i> Lihat Nota</button>`;
      }
    }

    const tombolHapus = roleAktif !== "viewer"
      ? `<button type="button" onclick="hapusTransaksi(${item.id})" class="ml-1.5 inline-flex items-center justify-center p-1.5 text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition" title="Hapus transaksi"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>`
      : "";

    baris.innerHTML = `
      <td class="py-3.5 px-4 whitespace-nowrap text-xs font-semibold text-slate-600">
        ${formatTanggalIndo(item.tanggal)}
      </td>
      <td class="py-3.5 px-4">
        <div class="flex items-center gap-3">
          ${ikonTipe}
          <span class="font-medium text-slate-800">${item.keterangan}</span>
        </div>
      </td>
      <td class="py-3.5 px-4 whitespace-nowrap text-right">
        ${nominalFormatted}
      </td>
      <td class="py-3.5 px-4 whitespace-nowrap text-center">
        <div class="inline-flex items-center justify-center">
          ${tombolNota}
          ${tombolHapus}
        </div>
      </td>
    `;

    tabelBody.appendChild(baris);
  });

  if (window.lucide) lucide.createIcons();
}

// ==========================================
// HAPUS TRANSAKSI DARI DATABASE (DELETE)
// ==========================================
window.hapusTransaksi = async function (id) {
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

// Pilihan Tipe Transaksi (Pemasukan / Pengeluaran)
document.querySelectorAll(".tipe-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    const tipeDipilih = btn.dataset.tipe;
    document.getElementById("tipe").value = tipeDipilih;

    document.querySelectorAll(".tipe-btn").forEach((b) => {
      b.className = "tipe-btn flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-semibold border border-slate-300 bg-white text-slate-600 hover:bg-slate-50 transition";
    });

    if (tipeDipilih === "masuk") {
      btn.className = "tipe-btn flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-bold border-2 border-emerald-600 bg-emerald-50 text-emerald-700 transition";
    } else {
      btn.className = "tipe-btn flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-bold border-2 border-rose-600 bg-rose-50 text-rose-700 transition";
    }
  });
});

// Logika Area Upload Bukti Nota (Dropzone)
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
  if (!e.target.closest("#hapus-file-nota")) {
    fileInputNota.click();
  }
});

fileInputNota.addEventListener("change", updateTampilanDropzone);

dropzoneNota.addEventListener("dragover", (e) => {
  e.preventDefault();
  dropzoneNota.classList.add("border-blue-600", "bg-blue-100/70");
});

dropzoneNota.addEventListener("dragleave", () => {
  dropzoneNota.classList.remove("border-blue-600", "bg-blue-100/70");
});

dropzoneNota.addEventListener("drop", (e) => {
  e.preventDefault();
  dropzoneNota.classList.remove("border-blue-600", "bg-blue-100/70");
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

// ==========================================
// SIMPAN TRANSAKSI BARU KE SUPABASE (CREATE)
// ==========================================
document.getElementById("form-transaksi").addEventListener("submit", async function (e) {
  e.preventDefault();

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
      const pathFile = `${Date.now()}_${namaBersih}`;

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
      .insert([{ tanggal, tipe, nominal, keterangan, nota_url: notaUrl }]);

    if (insertError) throw new Error("Gagal menyimpan data: " + insertError.message);

    this.reset();
    fileInputNota.value = "";
    updateTampilanDropzone();
    document.getElementById("tanggal").valueAsDate = new Date();
    tampilkanToast("Transaksi berhasil tersimpan di database!");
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

// Event listener tombol filter (Semua / Masuk / Keluar)
document.querySelectorAll(".filter-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".filter-btn").forEach((b) => {
      b.className = "filter-btn bg-slate-50 text-slate-700 border border-slate-200 hover:bg-blue-50 hover:text-blue-700 hover:border-blue-300 px-3 py-1 rounded-lg transition";
    });
    btn.className = "filter-btn bg-blue-600 text-white border border-blue-700 px-3 py-1 rounded-lg transition";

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
  roleAktif = e.target.value;
  const panelForm = document.getElementById("panel-form");
  const panelTabel = document.getElementById("panel-tabel");
  const bannerViewer = document.getElementById("banner-viewer");

  if (roleAktif === "viewer") {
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

  renderDashboard();
});

// Inisialisasi saat halaman dibuka
document.getElementById("tanggal").valueAsDate = new Date();
muatDataTransaksi();