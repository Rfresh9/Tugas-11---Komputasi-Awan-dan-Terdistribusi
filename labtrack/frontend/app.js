const API_HOST = window.location.hostname || "localhost";
const API_BASE = `http://${API_HOST}:8000/api`;

async function apiRequest(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `HTTP Error ${res.status}`);
  }
  return data;
}

function showAlert(elId, message, type = "error") {
  const el = document.getElementById(elId);
  if (!el) return;
  el.textContent = message;
  el.className = `alert alert-${type}`;
  setTimeout(() => {
    el.className = "alert";
  }, 3500);
}

function getSessionUser() {
  try {
    return JSON.parse(localStorage.getItem("labtrack_user"));
  } catch {
    return null;
  }
}

function setSessionUser(user) {
  localStorage.setItem("labtrack_user", JSON.stringify(user));
}

function clearSessionUser() {
  localStorage.removeItem("labtrack_user");
}

function openModal(id) {
  document.getElementById(id).classList.add("open");
}

function closeModal(id) {
  document.getElementById(id).classList.remove("open");
}

// --- AUTH PAGES ---
const loginForm = document.getElementById("login-form");
if (loginForm) {
  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const user = await apiRequest("/login", {
        method: "POST",
        body: JSON.stringify({
          nim: document.getElementById("nim").value,
          password: document.getElementById("password").value,
        }),
      });
      setSessionUser(user);
      window.location.href = "index.html";
    } catch (err) {
      showAlert("auth-alert", err.message, "error");
    }
  });
}

const registerForm = document.getElementById("register-form");
if (registerForm) {
  registerForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      await apiRequest("/register", {
        method: "POST",
        body: JSON.stringify({
          nama: document.getElementById("nama").value,
          nim: document.getElementById("nim").value,
          peran: document.getElementById("peran").value,
          password: document.getElementById("password").value,
        }),
      });
      showAlert("auth-alert", "Registrasi berhasil! Mengalihkan ke login...", "success");
      setTimeout(() => {
        window.location.href = "login.html";
      }, 1000);
    } catch (err) {
      showAlert("auth-alert", err.message, "error");
    }
  });
}

// --- DASHBOARD PAGE ---
const equipmentsTbody = document.getElementById("equipments-tbody");
if (equipmentsTbody) {
  let state = { users: [], equipments: [], loans: [] };

  const currentUser = getSessionUser();
  if (!currentUser) {
    window.location.href = "login.html";
  } else {
    document.getElementById("current-user-label").textContent =
      `${currentUser.nama} (${currentUser.user_id})`;
  }

  document.getElementById("logout-btn").addEventListener("click", () => {
    clearSessionUser();
    window.location.href = "login.html";
  });

  // Set default date today
  const loanDateInput = document.getElementById("loan-date");
  if (loanDateInput) {
    loanDateInput.value = new Date().toISOString().split("T")[0];
  }

  // Navigation View Switcher
  document.querySelectorAll(".nav-link").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".nav-link").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      const view = btn.dataset.view;
      const cardEquip = document.getElementById("card-equipments");
      const cardLoans = document.getElementById("card-loans");
      const cardUsers = document.getElementById("card-users");
      const cardLoanForm = document.getElementById("card-loan-form");

      if (view === "dashboard") {
        cardEquip.classList.remove("hidden");
        cardLoans.classList.remove("hidden");
        cardUsers.classList.add("hidden");
        cardLoanForm.classList.remove("hidden");
      } else if (view === "equipments") {
        cardEquip.classList.remove("hidden");
        cardLoans.classList.add("hidden");
        cardUsers.classList.add("hidden");
        cardLoanForm.classList.add("hidden");
      } else if (view === "users") {
        cardEquip.classList.add("hidden");
        cardLoans.classList.add("hidden");
        cardUsers.classList.remove("hidden");
        cardLoanForm.classList.add("hidden");
      } else if (view === "loans") {
        cardEquip.classList.add("hidden");
        cardLoans.classList.remove("hidden");
        cardUsers.classList.add("hidden");
        cardLoanForm.classList.remove("hidden");
      }
    });
  });

  async function loadAll(searchQuery = "") {
    try {
      const [users, equipments, loans] = await Promise.all([
        apiRequest("/users"),
        apiRequest(`/equipments${searchQuery ? `?q=${encodeURIComponent(searchQuery)}` : ""}`),
        apiRequest("/loans"),
      ]);
      state = { users, equipments, loans };
      renderAll();
    } catch (err) {
      showAlert("dash-alert", err.message, "error");
    }
  }

  function renderAll() {
    document.getElementById("stat-equipments").textContent = state.equipments.length;
    document.getElementById("stat-loans").textContent = state.loans.filter(
      (l) => l.status === "Dipinjam"
    ).length;
    document.getElementById("stat-users").textContent = state.users.length;

    // Render Equipments
    equipmentsTbody.innerHTML = state.equipments
      .map(
        (e) => `
      <tr>
        <td class="mono">${e.item_id}</td>
        <td>${e.nama_alat}</td>
        <td>${e.kategori}</td>
        <td class="mono">${e.stok}</td>
        <td class="actions-cell">
          <button class="btn btn-secondary btn-sm" onclick="editEquip('${e.item_id}')">Ubah</button>
          <button class="btn btn-danger btn-sm" onclick="deleteEquip('${e.item_id}')">Hapus</button>
        </td>
      </tr>`
      )
      .join("");

    // Render Loans
    document.getElementById("loans-tbody").innerHTML = state.loans
      .map(
        (l) => `
      <tr>
        <td class="mono">${l.loan_id}</td>
        <td>${l.nama_peminjam}</td>
        <td>${l.nama_alat}</td>
        <td class="mono">${l.tanggal_pinjam}</td>
        <td>
          <span class="badge ${l.status === "Dipinjam" ? "badge-warning" : "badge-success"}">
            ${l.status}
          </span>
        </td>
        <td class="actions-cell">
          ${
            l.status === "Dipinjam"
              ? `<button class="btn btn-primary btn-sm" onclick="returnLoan('${l.loan_id}')">Kembalikan</button>`
              : `<button class="btn btn-danger btn-sm" onclick="deleteLoan('${l.loan_id}')">Hapus</button>`
          }
        </td>
      </tr>`
      )
      .join("");

    // Render Users
    document.getElementById("users-tbody").innerHTML = state.users
      .map(
        (u) => `
      <tr>
        <td class="mono">${u.user_id}</td>
        <td>${u.nama}</td>
        <td>${u.nim}</td>
        <td>${u.peran}</td>
        <td class="actions-cell">
          <button class="btn btn-secondary btn-sm" onclick="editUser('${u.user_id}')">Ubah</button>
          <button class="btn btn-danger btn-sm" onclick="deleteUser('${u.user_id}')">Hapus</button>
        </td>
      </tr>`
      )
      .join("");

    // Render Loan Form Selects
    document.getElementById("loan-user").innerHTML = state.users
      .map((u) => `<option value="${u.user_id}">${u.nama} (${u.user_id})</option>`)
      .join("");

    document.getElementById("loan-item").innerHTML = state.equipments
      .map(
        (e) =>
          `<option value="${e.item_id}" ${e.stok <= 0 ? "disabled" : ""}>${e.nama_alat} (Stok: ${e.stok})</option>`
      )
      .join("");
  }

  // Search Equipment
  document.getElementById("search-equip").addEventListener("input", (e) => {
    loadAll(e.target.value);
  });

  // Submit Loan Form
  document.getElementById("loan-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      await apiRequest("/loans", {
        method: "POST",
        body: JSON.stringify({
          user_id: document.getElementById("loan-user").value,
          item_id: document.getElementById("loan-item").value,
          tanggal_pinjam: document.getElementById("loan-date").value,
        }),
      });
      showAlert("dash-alert", "Peminjaman berhasil dicatat.", "success");
      loadAll();
    } catch (err) {
      showAlert("dash-alert", err.message, "error");
    }
  });

  // Equipment CRUD
  document.getElementById("btn-add-equip").addEventListener("click", () => {
    document.getElementById("equip-modal-title").textContent = "Tambah Alat";
    document.getElementById("equip-id").value = "";
    document.getElementById("equip-nama").value = "";
    document.getElementById("equip-kategori").value = "";
    document.getElementById("equip-stok").value = 1;
    openModal("equip-modal");
  });

  window.editEquip = (id) => {
    const item = state.equipments.find((e) => e.item_id === id);
    if (!item) return;
    document.getElementById("equip-modal-title").textContent = "Ubah Alat";
    document.getElementById("equip-id").value = item.item_id;
    document.getElementById("equip-nama").value = item.nama_alat;
    document.getElementById("equip-kategori").value = item.kategori;
    document.getElementById("equip-stok").value = item.stok;
    openModal("equip-modal");
  };

  window.deleteEquip = async (id) => {
    try {
      await apiRequest(`/equipments/${id}`, { method: "DELETE" });
      showAlert("dash-alert", "Alat dihapus.", "success");
      loadAll();
    } catch (err) {
      showAlert("dash-alert", err.message, "error");
    }
  };

  document.getElementById("equip-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const id = document.getElementById("equip-id").value;
    const payload = {
      nama_alat: document.getElementById("equip-nama").value,
      kategori: document.getElementById("equip-kategori").value,
      stok: Number(document.getElementById("equip-stok").value),
    };
    try {
      if (id) {
        await apiRequest(`/equipments/${id}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest("/equipments", {
          method: "POST",
          body: JSON.stringify(payload),
        });
      }
      closeModal("equip-modal");
      showAlert("dash-alert", "Data alat disimpan.", "success");
      loadAll();
    } catch (err) {
      showAlert("dash-alert", err.message, "error");
    }
  });

  // Loan Actions
  window.returnLoan = async (id) => {
    try {
      await apiRequest(`/loans/${id}`, {
        method: "PUT",
        body: JSON.stringify({ status: "Dikembalikan" }),
      });
      showAlert("dash-alert", "Alat berhasil dikembalikan.", "success");
      loadAll();
    } catch (err) {
      showAlert("dash-alert", err.message, "error");
    }
  };

  window.deleteLoan = async (id) => {
    try {
      await apiRequest(`/loans/${id}`, { method: "DELETE" });
      showAlert("dash-alert", "Riwayat peminjaman dihapus.", "success");
      loadAll();
    } catch (err) {
      showAlert("dash-alert", err.message, "error");
    }
  };

  // User CRUD
  document.getElementById("btn-add-user").addEventListener("click", () => {
    document.getElementById("user-modal-title").textContent = "Tambah Pengguna";
    document.getElementById("user-id").value = "";
    document.getElementById("user-nama").value = "";
    document.getElementById("user-nim").value = "";
    document.getElementById("user-peran").value = "Mahasiswa";
    openModal("user-modal");
  });

  window.editUser = (id) => {
    const user = state.users.find((u) => u.user_id === id);
    if (!user) return;
    document.getElementById("user-modal-title").textContent = "Ubah Pengguna";
    document.getElementById("user-id").value = user.user_id;
    document.getElementById("user-nama").value = user.nama;
    document.getElementById("user-nim").value = user.nim;
    document.getElementById("user-peran").value = user.peran;
    openModal("user-modal");
  };

  window.deleteUser = async (id) => {
    try {
      await apiRequest(`/users/${id}`, { method: "DELETE" });
      showAlert("dash-alert", "Pengguna dihapus.", "success");
      loadAll();
    } catch (err) {
      showAlert("dash-alert", err.message, "error");
    }
  };

  document.getElementById("user-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const id = document.getElementById("user-id").value;
    const payload = {
      nama: document.getElementById("user-nama").value,
      nim: document.getElementById("user-nim").value,
      peran: document.getElementById("user-peran").value,
    };
    try {
      if (id) {
        await apiRequest(`/users/${id}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest("/users", {
          method: "POST",
          body: JSON.stringify(payload),
        });
      }
      closeModal("user-modal");
      showAlert("dash-alert", "Data pengguna disimpan.", "success");
      loadAll();
    } catch (err) {
      showAlert("dash-alert", err.message, "error");
    }
  });

  loadAll();
}
