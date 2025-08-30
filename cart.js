

document.addEventListener("DOMContentLoaded", () => {
  
  const SELECTORS = {
    cart: "#cart, .cart, .cart-items",                  // main container
    item: ".cart-item, .item, [data-item]",              // one line item
    btnPlus: ".plus, .btn-plus, [data-action='plus']",
    btnMinus: ".minus, .btn-minus, [data-action='minus']",
    btnDelete: ".delete, .btn-delete, [data-action='delete']",
    btnLike: ".like, .btn-like, .heart, [data-action='like']",
    qty: ".qty, .quantity, [data-qty]",                  // qty text or <input>
    unitPrice: ".unit-price, .price, [data-price]",      // unit price element
    lineTotal: ".line-total, .item-total, [data-line-total]",
    grandTotal: "#total, .total-price, [data-total]"
  };

  // ====== UTILS ======
  const moneyToNumber = (str) => {
    // Extract number incl. decimals (handles 1,234.56 or 1 234,56 styles)
    if (typeof str !== "string") str = String(str ?? "");
    const cleaned = str
      .replace(/[^0-9,.\-]/g, "")       // keep digits, signs and separators
      .replace(/(\d)[,\s](?=\d{3}\b)/g, "$1"); // drop thousand sep (comma/space)
    // If both , and . exist, assume . is decimal; if only , exists, treat as decimal
    if (cleaned.includes(",") && !cleaned.includes(".")) {
      return parseFloat(cleaned.replace(",", "."));
    }
    return parseFloat(cleaned);
  };

  const numberToMoney = (num, currencySymbol = "", localeGuess = undefined) => {
    if (!isFinite(num)) num = 0;
    // Try to respect existing currency symbol if found near the total element
    return (currencySymbol ? currencySymbol + " " : "") + num.toFixed(2);
  };

  const getCurrencySymbolNear = (el) => {
    if (!el) return "";
    const text = el.textContent || "";
    const symbolMatch = text.match(/[^0-9\s.,-]+/);
    return symbolMatch ? symbolMatch[0] : "";
  };

  const find = (root, sel) => root.querySelector(sel);
  const all = (root, sel) => Array.from(root.querySelectorAll(sel));

  // ====== CORE ======
  const cartEl = document.querySelector(SELECTORS.cart) || document;

  // Ensure each item has a cached unit price in dataset
  const initItem = (item) => {
    if (!item) return;
    // Quantity element (text or input)
    const qtyEl = find(item, SELECTORS.qty);
    // Unit price: prefer data-price; else parse text
    const unitPriceEl = find(item, SELECTORS.unitPrice);
    let unitPrice = 0;

    if (unitPriceEl) {
      if (unitPriceEl.dataset.price) {
        unitPrice = parseFloat(unitPriceEl.dataset.price);
      } else {
        unitPrice = moneyToNumber(unitPriceEl.textContent);
        // cache for quick use
        unitPriceEl.dataset.price = String(unitPrice || 0);
      }
    } else if (item.dataset.unitPrice) {
      unitPrice = parseFloat(item.dataset.unitPrice);
    }

    // If item has no qty yet, default to 1
    let qtyVal = getQtyValue(qtyEl);
    if (!Number.isInteger(qtyVal) || qtyVal < 1) {
      qtyVal = 1;
      setQtyValue(qtyEl, qtyVal);
    }

    // Initial line total
    updateLineTotal(item);
  };

  const getQtyValue = (qtyEl) => {
    if (!qtyEl) return 1;
    if ("value" in qtyEl) {
      const n = parseInt(qtyEl.value, 10);
      return Number.isFinite(n) ? n : 1;
    }
    const n = parseInt(qtyEl.textContent.trim(), 10);
    return Number.isFinite(n) ? n : 1;
  };

  const setQtyValue = (qtyEl, val) => {
    val = Math.max(0, Math.floor(val));
    if (!qtyEl) return;
    if ("value" in qtyEl) {
      qtyEl.value = String(val);
    } else {
      qtyEl.textContent = String(val);
    }
  };

  const getUnitPrice = (item) => {
    const unitPriceEl = find(item, SELECTORS.unitPrice);
    if (unitPriceEl?.dataset.price) {
      const p = parseFloat(unitPriceEl.dataset.price);
      return isFinite(p) ? p : 0;
    }
    if (unitPriceEl) {
      return moneyToNumber(unitPriceEl.textContent);
    }
    if (item.dataset.unitPrice) {
      const p = parseFloat(item.dataset.unitPrice);
      return isFinite(p) ? p : 0;
    }
    return 0;
  };

  const updateLineTotal = (item) => {
    const qtyEl = find(item, SELECTORS.qty);
    const totalEl = find(item, SELECTORS.lineTotal);
    const unitPriceEl = find(item, SELECTORS.unitPrice);
    const qty = getQtyValue(qtyEl);
    const unit = getUnitPrice(item);
    const line = Math.max(0, qty * unit);

    if (totalEl) {
      const sym = getCurrencySymbolNear(totalEl) || getCurrencySymbolNear(unitPriceEl);
      totalEl.textContent = numberToMoney(line, sym);
    }
    updateGrandTotal();
  };

  const updateGrandTotal = () => {
    const totalEl = document.querySelector(SELECTORS.grandTotal);
    if (!totalEl) return;

    const symHint = getCurrencySymbolNear(totalEl);
    let sum = 0;

    for (const item of all(cartEl, SELECTORS.item)) {
      const qtyEl = find(item, SELECTORS.qty);
      const qty = getQtyValue(qtyEl);
      const unit = getUnitPrice(item);
      sum += Math.max(0, qty * unit);
    }
    totalEl.textContent = numberToMoney(sum, symHint);
  };

  const changeQty = (item, delta) => {
    const qtyEl = find(item, SELECTORS.qty);
    const next = Math.max(0, getQtyValue(qtyEl) + delta);
    setQtyValue(qtyEl, next);
    // If qty hits 0, you can either keep the row with 0 or remove it—here we keep it.
    updateLineTotal(item);
  };

  const deleteItem = (item) => {
    item?.remove();
    updateGrandTotal();
  };

  const toggleLike = (btn) => {
    // Toggle a visual class and ARIA state
    btn.classList.toggle("liked");
    const pressed = btn.getAttribute("aria-pressed") === "true";
    btn.setAttribute("aria-pressed", String(!pressed));
  };

  // Initialize items on load
  all(cartEl, SELECTORS.item).forEach(initItem);
  updateGrandTotal();

  // ====== EVENTS (delegated) ======
  cartEl.addEventListener("click", (e) => {
    const target = e.target.closest(
      [
        SELECTORS.btnPlus,
        SELECTORS.btnMinus,
        SELECTORS.btnDelete,
        SELECTORS.btnLike
      ].join(", ")
    );
    if (!target) return;

    const item = e.target.closest(SELECTORS.item);

    if (target.matches(SELECTORS.btnPlus)) {
      changeQty(item, +1);
    } else if (target.matches(SELECTORS.btnMinus)) {
      changeQty(item, -1);
    } else if (target.matches(SELECTORS.btnDelete)) {
      deleteItem(item);
    } else if (target.matches(SELECTORS.btnLike)) {
      toggleLike(target);
    }
  });

  // If quantity is an <input>, reflect manual edits
  cartEl.addEventListener("input", (e) => {
    const qtyEl = e.target.closest(SELECTORS.qty);
    if (!qtyEl) return;
    const item = e.target.closest(SELECTORS.item);
    // sanitize
    const n = Math.max(0, parseInt(e.target.value || "0", 10) || 0);
    setQtyValue(qtyEl, n);
    updateLineTotal(item);
  });

  // Optional: Recalculate on changes that might affect price text dynamically
  const mo = new MutationObserver(() => updateGrandTotal());
  mo.observe(cartEl, { childList: true, subtree: true, characterData: true });
});
