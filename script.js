// ================= STATE =================
let teaBrands = [];
let teaProducts = [];
let activeCategory = "Plain Tea";
let activeBrand = null;
let cart = JSON.parse(localStorage.getItem("leafora_cart")) || [];
let currentUser = JSON.parse(localStorage.getItem("leafora_user")) || null;

// ================= DOM ELEMENTS =================
const productsGrid = document.getElementById("productsGrid");
const brandsGrid = document.getElementById("brandsGrid");
const productSectionTitle = document.getElementById("productSectionTitle");
const activeBrandFilter = document.getElementById("activeBrandFilter");
const selectedBrandLabel = document.getElementById("selectedBrandLabel");
const cartCount = document.getElementById("cartCount");
const cartItemsContainer = document.getElementById("cartItemsContainer");

// ================= INITIALIZE =================
document.addEventListener("DOMContentLoaded", async () => {
  updateCartUI();
  updateUserUI();
  setupEventListeners();
  await loadCatalogFromBackend();
});

// ================= BACKEND DATA FETCH =================
async function loadCatalogFromBackend() {
  try {
    const params = new URLSearchParams({
      category: activeCategory,
      brand: activeBrand || ""
    });

    const response = await fetch(`api/get_products.php?${params.toString()}`);
    if (!response.ok) {
      throw new Error("Failed to load catalog from server");
    }

    const data = await response.json();
    if (Array.isArray(data.brands)) {
      teaBrands = data.brands;
    }
    if (Array.isArray(data.products)) {
      teaProducts = data.products;
    }
  } catch (err) {
    console.warn("Backend catalog fetch failed:", err);
    showToast("Could not connect to server catalog. Please check XAMPP/API.");
  }

  renderBrands();
  renderProducts();
}

// ================= RENDER BRANDS =================
function renderBrands() {
  if (!brandsGrid) return;

  brandsGrid.innerHTML = teaBrands
    .map(
      brand => `
    <div class="brand-card ${activeBrand === brand ? "active" : ""}" data-brand="${escapeHtml(brand)}">
      ${escapeHtml(brand)}
    </div>
  `
    )
    .join("");
}

// ================= RENDER PRODUCTS =================
function renderProducts() {
  if (!productsGrid) return;

  if (activeBrand) {
    activeBrandFilter.style.display = "flex";
    selectedBrandLabel.textContent = activeBrand;
    productSectionTitle.textContent = `${activeBrand} Collection`;
  } else {
    activeBrandFilter.style.display = "none";
    if (activeCategory === "All") {
      productSectionTitle.textContent = "Explore All Ceylon Teas";
    } else {
      productSectionTitle.textContent = `Explore ${activeCategory}`;
    }
  }

  if (!teaProducts || teaProducts.length === 0) {
    productsGrid.innerHTML = `
      <div style="grid-column: 1 / -1; text-align: center; padding: 40px; background: #fff; border-radius: 12px;">
        <h3 style="color: var(--green-dark); margin-bottom: 8px;">Available for Wholesale & Retail Order</h3>
        <p style="color: var(--text-muted); margin-bottom: 16px;">Contact Leafora directly for full ${escapeHtml(activeBrand || "")} catalog and bulk availability.</p>
        <a href="#contact" class="btn btn-green">Inquire Now</a>
      </div>
    `;
    return;
  }

  productsGrid.innerHTML = teaProducts
    .map(product => {
      const weights = Array.isArray(product.weights) && product.weights.length > 0
        ? product.weights
        : ["100g", "250g", "500g", "1kg"];

      return `
    <article class="product-card">
      <div class="product-img-wrap">
        <img src="${escapeHtml(product.image || "")}" alt="${escapeHtml(product.name)}" />
      </div>
      <div class="product-body">
        <span class="product-tag">LEAFORA SELECTION • ${escapeHtml((product.brand || "").toUpperCase())}</span>
        <h3>${escapeHtml(product.name)}</h3>
        <p class="product-desc">${escapeHtml(product.description || "")}</p>

        <label class="weight-label" for="weight-${product.id}">Select Weight</label>
        <select class="weight-select" id="weight-${product.id}">
          ${weights.map(w => `<option value="${escapeHtml(w)}">${escapeHtml(w)}</option>`).join("")}
        </select>

        <p class="price-note">Price: Contact for details</p>
        <button class="btn btn-green btn-block" onclick="addToCart(${product.id})">Add to Cart</button>
      </div>
    </article>
  `;
    })
    .join("");
}

// ================= CART LOGIC =================
window.addToCart = function addToCart(productId) {
  const product = teaProducts.find(p => Number(p.id) === Number(productId));
  if (!product) return;

  const weightSelect = document.getElementById(`weight-${productId}`);
  const fallbackWeight = Array.isArray(product.weights) && product.weights.length > 0 ? product.weights[0] : "250g";
  const selectedWeight = weightSelect ? weightSelect.value : fallbackWeight;

  const existingIndex = cart.findIndex(
    item => Number(item.id) === Number(productId) && item.weight === selectedWeight
  );

  if (existingIndex > -1) {
    cart[existingIndex].qty += 1;
  } else {
    cart.push({
      id: product.id,
      name: product.name,
      brand: product.brand,
      weight: selectedWeight,
      qty: 1
    });
  }

  saveAndRefreshCart();
  showToast(`Added ${product.name} (${selectedWeight}) to cart!`);
};

window.updateItemQty = function updateItemQty(index, delta) {
  if (!cart[index]) return;
  cart[index].qty += delta;
  if (cart[index].qty <= 0) {
    cart.splice(index, 1);
  }
  saveAndRefreshCart();
};

function saveAndRefreshCart() {
  localStorage.setItem("leafora_cart", JSON.stringify(cart));
  updateCartUI();
}

function updateCartUI() {
  const totalItems = cart.reduce((sum, item) => sum + item.qty, 0);
  cartCount.textContent = totalItems;

  if (cart.length === 0) {
    cartItemsContainer.innerHTML = `<p style="color: var(--text-muted); text-align: center; margin-top: 40px;">Your cart is empty. Select a tea weight and click "Add to Cart".</p>`;
    return;
  }

  cartItemsContainer.innerHTML = cart
    .map(
      (item, idx) => `
    <div class="cart-item">
      <div class="cart-item-info">
        <h4>${escapeHtml(item.name)}</h4>
        <p>${escapeHtml(item.brand)} • Weight: <strong>${escapeHtml(item.weight)}</strong></p>
      </div>
      <div class="qty-controls">
        <button class="qty-btn" onclick="updateItemQty(${idx}, -1)">−</button>
        <span>${item.qty}</span>
        <button class="qty-btn" onclick="updateItemQty(${idx}, 1)">+</button>
      </div>
    </div>
  `
    )
    .join("");
}

// ================= AUTH & UI HELPERS =================
function updateUserUI() {
  const userStatusText = document.getElementById("userStatusText");
  if (currentUser && currentUser.name) {
    userStatusText.textContent = `Hi, ${currentUser.name.split(" ")[0]}`;
  } else {
    userStatusText.textContent = "Login";
  }
}

function showToast(message) {
  const toast = document.getElementById("toastNotification");
  toast.textContent = message;
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 3200);
}

function escapeHtml(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

// ================= EVENT LISTENERS =================
function setupEventListeners() {
  // Category Filter Tabs
  document.querySelectorAll(".filter-tab").forEach(tab => {
    tab.addEventListener("click", async () => {
      document.querySelectorAll(".filter-tab").forEach(t => t.classList.remove("active"));
      tab.classList.add("active");
      activeCategory = tab.dataset.category;
      await loadCatalogFromBackend();
    });
  });

  // Collection Cards -> Filter & Scroll to Products
  document.querySelectorAll(".collection-card").forEach(card => {
    card.addEventListener("click", async () => {
      activeCategory = card.dataset.filterCategory;
      activeBrand = null;
      document.querySelectorAll(".filter-tab").forEach(t => {
        t.classList.toggle("active", t.dataset.category === activeCategory);
      });
      await loadCatalogFromBackend();
      document.getElementById("products").scrollIntoView({ behavior: "smooth" });
    });
  });

  // Brand Cards Click -> Filter by Brand
  brandsGrid.addEventListener("click", async e => {
    const card = e.target.closest(".brand-card");
    if (!card) return;
    activeBrand = card.dataset.brand;
    activeCategory = "All";
    document.querySelectorAll(".filter-tab").forEach(t => {
      t.classList.toggle("active", t.dataset.category === "All");
    });
    await loadCatalogFromBackend();
    document.getElementById("products").scrollIntoView({ behavior: "smooth" });
  });

  // Clear Brand Filter
  document.getElementById("clearBrandFilter").addEventListener("click", async () => {
    activeBrand = null;
    await loadCatalogFromBackend();
  });

  // Cart Drawer Toggle
  const cartDrawer = document.getElementById("cartDrawer");
  document.getElementById("openCartBtn").addEventListener("click", () => cartDrawer.classList.add("open"));
  document.getElementById("closeCartBtn").addEventListener("click", () => cartDrawer.classList.remove("open"));
  cartDrawer.addEventListener("click", e => {
    if (e.target === cartDrawer) cartDrawer.classList.remove("open");
  });

  document.getElementById("clearCartBtn").addEventListener("click", () => {
    cart = [];
    saveAndRefreshCart();
    showToast("Cart cleared.");
  });

  // Save Inquiry to MySQL & Send Cart to Leafora WhatsApp (+94 75 852 6899)
  document.getElementById("checkoutWhatsAppBtn").addEventListener("click", async () => {
    if (cart.length === 0) {
      showToast("Your cart is empty!");
      return;
    }

    try {
      await fetch("api/inquiry.php", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_id: currentUser ? currentUser.id || null : null,
          items: cart,
          channel: "whatsapp"
        })
      });
    } catch (err) {
      console.warn("Could not save inquiry to DB:", err);
    }

    const lines = cart.map((item, i) => `${i + 1}. ${item.name} (${item.brand}) - ${item.weight} x ${item.qty}`);
    const msg = `Hello LEAFORA - CEYLON TEA, I would like to request pricing and availability for:\n\n${lines.join("\n")}`;
    window.open(`https://wa.me/94758526899?text=${encodeURIComponent(msg)}`, "_blank");
  });

  // Auth Modal Toggle
  const authModal = document.getElementById("authModal");
  const loginView = document.getElementById("loginView");
  const registerView = document.getElementById("registerView");

  document.getElementById("openLoginBtn").addEventListener("click", () => {
    if (currentUser) {
      if (confirm(`Logged in as ${currentUser.email}. Do you want to logout?`)) {
        currentUser = null;
        localStorage.removeItem("leafora_user");
        updateUserUI();
        showToast("Logged out successfully.");
      }
      return;
    }
    loginView.style.display = "block";
    registerView.style.display = "none";
    authModal.classList.add("open");
  });

  document.getElementById("closeAuthModal").addEventListener("click", () => authModal.classList.remove("open"));
  document.getElementById("backHomeFromLogin").addEventListener("click", e => {
    e.preventDefault();
    authModal.classList.remove("open");
  });

  document.getElementById("switchToRegister").addEventListener("click", e => {
    e.preventDefault();
    loginView.style.display = "none";
    registerView.style.display = "block";
  });

  document.getElementById("switchToLogin").addEventListener("click", e => {
    e.preventDefault();
    registerView.style.display = "none";
    loginView.style.display = "block";
  });

  // Login Form Submit -> PHP API
  document.getElementById("loginForm").addEventListener("submit", async e => {
    e.preventDefault();
    const email = document.getElementById("loginEmail").value.trim();
    const password = document.getElementById("loginPassword").value;

    try {
      const response = await fetch("api/auth.php?action=login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password })
      });
      const data = await response.json();

      if (!response.ok) {
        showToast(data.error || "Login failed.");
        return;
      }

      currentUser = data.user;
      localStorage.setItem("leafora_user", JSON.stringify(currentUser));
      updateUserUI();
      authModal.classList.remove("open");
      e.target.reset();
      showToast(`Welcome back, ${currentUser.name}!`);
    } catch (err) {
      showToast("Server error during login.");
    }
  });

  // Register Form Submit -> PHP API
  document.getElementById("registerForm").addEventListener("submit", async e => {
    e.preventDefault();
    const name = document.getElementById("regName").value.trim();
    const email = document.getElementById("regEmail").value.trim();
    const account_type = document.getElementById("regType").value;
    const password = document.getElementById("regPassword").value;

    try {
      const response = await fetch("api/auth.php?action=register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, account_type, password })
      });
      const data = await response.json();

      if (!response.ok) {
        showToast(data.error || "Registration failed.");
        return;
      }

      currentUser = data.user;
      localStorage.setItem("leafora_user", JSON.stringify(currentUser));
      updateUserUI();
      authModal.classList.remove("open");
      e.target.reset();
      showToast(`Account created! Welcome to Leafora, ${currentUser.name}.`);
    } catch (err) {
      showToast("Server error during registration.");
    }
  });

  // Contact Form Submit -> PHP API
  document.getElementById("contactForm").addEventListener("submit", async e => {
    e.preventDefault();
    const name = document.getElementById("contactName").value.trim();
    const email = document.getElementById("contactEmail").value.trim();
    const subject = document.getElementById("contactSubject").value.trim();
    const message = document.getElementById("contactMessage").value.trim();

    try {
      const response = await fetch("api/contact.php", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, subject, message })
      });
      const data = await response.json();

      if (!response.ok) {
        showToast(data.error || "Could not send message.");
        return;
      }

      showToast(`Thank you, ${name}! Your message has been sent to Leafora.`);
      e.target.reset();
    } catch (err) {
      showToast("Server error while sending message.");
    }
  });

  // Mobile Menu Toggle
  document.getElementById("mobileMenuBtn").addEventListener("click", () => {
    document.getElementById("navLinks").classList.toggle("open");
  });
}