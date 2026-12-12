document.addEventListener("DOMContentLoaded", () => {
  const navbar = document.querySelector(".kfc-navbar");
  const navLinks = document.querySelectorAll(".kfc-nav-link");
  const menuFiltersEl = document.getElementById("menuFilters");
  const menuGridEl = document.getElementById("menuGrid");
  const cartCountEl = document.getElementById("cartCount");
  const cartItemsList = document.getElementById("cartItemsList");
  const cartTotalEl = document.getElementById("cartTotal");
  const checkoutBtn = document.getElementById("checkoutBtn");
  const clearCartBtn = document.getElementById("clearCartBtn");
  const orderAlert = document.getElementById("orderAlert");
  const toastEl = document.getElementById("kfcToast");
  const toastMessageEl = document.getElementById("kfcToastMessage");

  // Fallback CSV used only when fetch("data/menu.csv") is blocked (e.g. file:// protocol)
  const FALLBACK_CSV = `id,name,category,price,unit,description,image,is_featured,available
KFC01,Gà rán,Gà rán,40000,Miếng,"Lớp vỏ vàng giòn rụm, thịt gà mềm mọng đậm đà hương vị truyền thống.",images/ga-ran.svg,true,true
KFC02,Gà giòn cay,Gà rán,42000,Miếng,"Gà rán tẩm bột giòn rụm với vị cay nồng hấp dẫn.",images/ga-gion-cay.svg,true,true
KFC03,Gà rán không xương (3 miếng),Gà rán,45000,Phần,"Thịt ức gà phi lê chiên giòn tiện lợi, dễ ăn cho mọi lứa tuổi.",images/ga-khong-xuong.svg,false,true
KFC04,Cánh gà giòn cay (3 miếng),Gà rán,52000,Phần,"Cánh gà chiên giòn nóng hổi thấm đều gia vị cay nhẹ.",images/canh-ga.svg,false,true
KFC05,Burger Zinger,Burger & Cơm,55000,Cái,"Burger kẹp phi lê gà giòn cay cùng xà lách tươi và sốt mayonnaise.",images/burger-zinger.svg,true,true
KFC06,Burger Tôm,Burger & Cơm,48000,Cái,"Nhân tôm chiên giòn vàng ruộm kết hợp sốt tartar béo ngậy.",images/burger-tom.svg,false,true
KFC07,Cơm gà quay tiêu,Burger & Cơm,49000,Phần,"Cơm trắng dẻo ăn kèm đùi gà quay sốt tiêu đen đậm vị.",images/com-ga-quay-tieu.svg,false,true
KFC08,Khoai tây chiên,Món ăn kèm,20000,Phần,"Khoai tây chiên giòn tan bên ngoài, bùi thơm bên trong ăn kèm tương ớt.",images/khoai-tay-chien.svg,true,true
KFC09,Khoai tây nghiền,Món ăn kèm,18000,Phần,"Khoai tây nghiền mịn béo ngậy phủ sốt gravy đặc trưng KFC.",images/khoai-tay-nghien.svg,false,true
KFC10,Salad bắp cải,Món ăn kèm,18000,Phần,"Bắp cải và cà rốt thái sợi trộn sốt chua ngọt thanh mát.",images/salad-bap-cai.svg,false,true
KFC11,Bánh trứng Egg Tart,Tráng miệng,22000,Cái,"Vỏ bánh ngàn lớp giòn xốp ôm trọn nhân kem trứng nướng thơm lừng.",images/egg-tart.svg,false,true
KFC12,Pepsi,Đồ uống,10000,Ly,"Nước ngọt có ga mát lạnh sảng khoái, giải nhiệt hoàn hảo cùng gà rán.",images/pepsi.svg,true,true
KFC13,Trà đào,Đồ uống,25000,Ly,"Trà đào thanh mát kết hợp miếng đào giòn ngọt dịu.",images/tra-dao.svg,false,true
KFC14,Combo Gà Rán 1 Người,Combo,85000,Combo,"Gồm 2 miếng gà rán giòn, 1 phần khoai tây chiên vừa và 1 ly Pepsi.",images/combo-1-nguoi.svg,true,true
KFC15,Combo Gia Đình (5 miếng),Combo,199000,Combo,"Gồm 5 miếng gà rán, 2 phần khoai tây chiên, 1 salad bắp cải và 3 ly Pepsi.",images/combo-gia-dinh.svg,true,true`;

  const cart = new Map();
  const bsToast = toastEl ? new bootstrap.Toast(toastEl, { delay: 2200 }) : null;
  let allProducts = [];
  let activeCategory = "Tất cả";

  // Navbar shadow on scroll
  window.addEventListener("scroll", () => {
    if (navbar) {
      navbar.classList.toggle("scrolled", window.scrollY > 12);
    }
  });

  // Update active state when clicking nav links
  navLinks.forEach((link) => {
    link.addEventListener("click", () => {
      navLinks.forEach((item) => item.classList.remove("active"));
      link.classList.add("active");
    });
  });

  function formatVND(amount) {
    return amount.toLocaleString("vi-VN") + " VND";
  }

  function escapeHtml(text) {
    return String(text ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function parseCSV(csvText) {
    const rows = [];
    let currentRow = [];
    let currentField = "";
    let inQuotes = false;
    const text = csvText.replace(/^\uFEFF/, "").trim();

    for (let i = 0; i < text.length; i += 1) {
      const char = text[i];
      const nextChar = text[i + 1];

      if (inQuotes) {
        if (char === '"' && nextChar === '"') {
          currentField += '"';
          i += 1;
        } else if (char === '"') {
          inQuotes = false;
        } else {
          currentField += char;
        }
      } else if (char === '"') {
        inQuotes = true;
      } else if (char === ",") {
        currentRow.push(currentField.trim());
        currentField = "";
      } else if (char === "\r" || char === "\n") {
        if (char === "\r" && nextChar === "\n") {
          i += 1;
        }
        currentRow.push(currentField.trim());
        if (currentRow.some((cell) => cell !== "")) {
          rows.push(currentRow);
        }
        currentRow = [];
        currentField = "";
      } else {
        currentField += char;
      }
    }

    if (currentField !== "" || currentRow.length > 0) {
      currentRow.push(currentField.trim());
      if (currentRow.some((cell) => cell !== "")) {
        rows.push(currentRow);
      }
    }

    if (rows.length < 2) return [];

    const headers = rows[0];
    return rows.slice(1).map((cols) => {
      const record = {};
      headers.forEach((header, idx) => {
        record[header] = cols[idx] ?? "";
      });
      return {
        id: record.id,
        name: record.name,
        category: record.category,
        price: Number(record.price) || 0,
        unit: record.unit,
        description: record.description,
        image: record.image,
        isFeatured: record.is_featured === "true",
        available: record.available !== "false",
      };
    });
  }

  function renderFilters() {
    if (!menuFiltersEl) return;

    const categories = ["Tất cả", ...new Set(allProducts.map((item) => item.category).filter(Boolean))];

    menuFiltersEl.innerHTML = categories
      .map((category) => {
        const isActive = category === activeCategory ? "active" : "";
        return `<button type="button" class="btn btn-filter ${isActive}" data-category="${escapeHtml(category)}">${escapeHtml(category)}</button>`;
      })
      .join("");
  }

  function renderMenu() {
    if (!menuGridEl) return;

    const filtered =
      activeCategory === "Tất cả"
        ? allProducts
        : allProducts.filter((item) => item.category === activeCategory);

    if (filtered.length === 0) {
      menuGridEl.innerHTML =
        '<div class="col-12 text-center py-4 text-muted">Không có sản phẩm nào trong danh mục này.</div>';
      return;
    }

    menuGridEl.innerHTML = filtered
      .map((item) => {
        const unitLabel = item.unit ? ` / ${escapeHtml(item.unit)}` : "";
        const featuredBadge = item.isFeatured
          ? '<span class="product-badge-featured">Nổi bật</span>'
          : "";

        return `
          <div class="col-md-6 col-lg-4">
            <article class="card product-card">
              <div class="product-img-box">
                <span class="product-badge">${escapeHtml(item.category)}</span>
                ${featuredBadge}
                <img
                  src="${escapeHtml(item.image)}"
                  alt="${escapeHtml(item.name)}"
                  loading="lazy"
                  onerror="this.onerror=null;this.src='images/ga-ran.svg';"
                />
              </div>
              <div class="card-body p-4 d-flex flex-column text-center">
                <h3 class="product-title mb-2">${escapeHtml(item.name)}</h3>
                <p class="text-muted small mb-3">${escapeHtml(item.description)}</p>
                <div class="mt-auto">
                  <p class="product-price mb-3">${formatVND(item.price)}<span class="fs-6 fw-semibold text-muted">${unitLabel}</span></p>
                  <button
                    type="button"
                    class="btn btn-add-item w-100"
                    data-name="${escapeHtml(item.name)}"
                    data-price="${item.price}"
                  >
                    <i class="bi bi-plus-circle me-1"></i> Chọn món
                  </button>
                </div>
              </div>
            </article>
          </div>
        `;
      })
      .join("");
  }

  async function loadMenu() {
    let csvText = "";
    try {
      const response = await fetch("data/menu.csv", { cache: "no-store" });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      csvText = await response.text();
    } catch {
      csvText = FALLBACK_CSV;
    }

    allProducts = parseCSV(csvText).filter((item) => item.available);
    renderFilters();
    renderMenu();
  }

  if (menuFiltersEl) {
    menuFiltersEl.addEventListener("click", (event) => {
      const btn = event.target.closest(".btn-filter");
      if (!btn) return;
      activeCategory = btn.dataset.category || "Tất cả";
      renderFilters();
      renderMenu();
    });
  }

  if (menuGridEl) {
    menuGridEl.addEventListener("click", (event) => {
      const button = event.target.closest(".btn-add-item");
      if (!button) return;

      const name = button.dataset.name;
      const price = Number(button.dataset.price);

      if (orderAlert) {
        orderAlert.classList.add("d-none");
      }

      if (cart.has(name)) {
        cart.get(name).qty += 1;
      } else {
        cart.set(name, { price, qty: 1 });
      }

      renderCart();

      if (toastMessageEl && bsToast) {
        toastMessageEl.textContent = `Đã thêm "${name}" vào giỏ hàng!`;
        bsToast.show();
      }
    });
  }

  function renderCart() {
    let totalQty = 0;
    let totalPrice = 0;

    cart.forEach((item) => {
      totalQty += item.qty;
      totalPrice += item.price * item.qty;
    });

    if (cartCountEl) {
      cartCountEl.textContent = String(totalQty);
    }

    if (!cartItemsList || !cartTotalEl) return;

    if (cart.size === 0) {
      cartItemsList.innerHTML =
        '<p class="text-muted mb-0 text-center py-3">Giỏ hàng của bạn đang trống. Hãy chọn món từ thực đơn nhé!</p>';
      cartTotalEl.textContent = "0 VND";
      if (checkoutBtn) checkoutBtn.disabled = true;
      return;
    }

    if (checkoutBtn) checkoutBtn.disabled = false;

    const rows = [];
    cart.forEach((item, name) => {
      rows.push(`
        <div class="d-flex justify-content-between align-items-center py-2 border-bottom">
          <div>
            <div class="fw-bold">${escapeHtml(name)}</div>
            <small class="text-muted">${formatVND(item.price)} x ${item.qty}</small>
          </div>
          <div class="d-flex align-items-center gap-2">
            <span class="fw-bold text-danger">${formatVND(item.price * item.qty)}</span>
            <button type="button" class="btn btn-sm btn-outline-secondary rounded-circle qty-minus" data-name="${escapeHtml(name)}" aria-label="Giảm ${escapeHtml(name)}">-</button>
            <button type="button" class="btn btn-sm btn-outline-danger rounded-circle qty-plus" data-name="${escapeHtml(name)}" aria-label="Tăng ${escapeHtml(name)}">+</button>
          </div>
        </div>
      `);
    });

    cartItemsList.innerHTML = rows.join("");
    cartTotalEl.textContent = formatVND(totalPrice);

    cartItemsList.querySelectorAll(".qty-minus").forEach((btn) => {
      btn.addEventListener("click", () => {
        const name = btn.dataset.name;
        const entry = cart.get(name);
        if (!entry) return;
        if (entry.qty <= 1) {
          cart.delete(name);
        } else {
          entry.qty -= 1;
        }
        renderCart();
      });
    });

    cartItemsList.querySelectorAll(".qty-plus").forEach((btn) => {
      btn.addEventListener("click", () => {
        const name = btn.dataset.name;
        const entry = cart.get(name);
        if (!entry) return;
        entry.qty += 1;
        renderCart();
      });
    });
  }

  if (clearCartBtn) {
    clearCartBtn.addEventListener("click", () => {
      cart.clear();
      if (orderAlert) orderAlert.classList.add("d-none");
      renderCart();
    });
  }

  if (checkoutBtn) {
    checkoutBtn.addEventListener("click", () => {
      if (cart.size === 0) return;
      cart.clear();
      renderCart();
      if (orderAlert) {
        orderAlert.classList.remove("d-none");
      }
    });
  }

  renderCart();
  loadMenu();
});
