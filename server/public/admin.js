const $ = (id) => document.getElementById(id);
const state = { view: "overview", setup: { archive: false, stock: false }, categories: [],
  pages: { products: 1, orders: 1, customers: 1 }, productId: null, passwordTarget: null };
const statusNames = ["Received", "On the way", "Delivered", "Cancelled"];
const money = (value) => `${new Intl.NumberFormat("vi-VN").format(Number(value) || 0)} ₫`;
const date = (value) => value ? String(value).slice(0, 10) : "—";

function message(id, value = "") {
  const element = $(id);
  element.textContent = value;
  element.hidden = !value;
}
function clear(element) { element.replaceChildren(); }
function textElement(tag, value, className = "") {
  const element = document.createElement(tag);
  element.textContent = value == null ? "" : String(value);
  if (className) element.className = className;
  return element;
}
function action(label, handler, className = "table-action") {
  const button = textElement("button", label, className);
  button.type = "button";
  button.addEventListener("click", handler);
  return button;
}
function cell(value) {
  const element = document.createElement("td");
  if (value instanceof Node) element.append(value);
  else element.textContent = value == null ? "" : String(value);
  return element;
}
function emptyRow(body, columns, messageText) {
  const row = document.createElement("tr");
  const item = cell(messageText);
  item.colSpan = columns;
  item.className = "muted";
  row.append(item);
  body.append(row);
}
function photoUrl(link) {
  const first = String(link || "").split("|")[0].trim();
  return first ? `/images/${first.split("/").map(encodeURIComponent).join("/")}` : "";
}
function photo(link) {
  const url = photoUrl(link);
  if (!url) return textElement("span", "No photo", "muted");
  const image = document.createElement("img");
  image.className = "thumb";
  image.src = url;
  image.alt = "";
  image.loading = "lazy";
  return image;
}
function tag(label, variant = "") { return textElement("span", label, `tag ${variant}`); }
function section(title, ...lines) {
  const element = document.createElement("section");
  element.className = "detail-section";
  element.append(textElement("h3", title), ...lines);
  return element;
}
function line(value) { return textElement("p", value || "—"); }
const modalOpeners = new Map();
function closeModal(id) {
  if ($(id).hidden) return;
  $(id).hidden = true;
  const opener = modalOpeners.get(id);
  modalOpeners.delete(id);
  if (opener?.isConnected && !opener.closest("[hidden]")) opener.focus();
}
function openModal(id) {
  if ($(id).hidden) modalOpeners.set(id, document.activeElement);
  $(id).hidden = false;
  const preferred = id === "product-modal" ? $(id).querySelector('input[name="name"]') : null;
  (preferred || $(id).querySelector("input:not([hidden]), button:not([disabled])"))?.focus();
}

async function api(path, options = {}) {
  const method = (options.method || "GET").toUpperCase();
  const headers = { ...(method !== "GET" ? { "X-Admin-Request": "1" } : {}), ...options.headers };
  const response = await fetch(`/admin/api/${path}`, {
    credentials: "same-origin", cache: "no-store", ...options, headers
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    if (response.status === 401 && !["login", "me"].includes(path)) showLogin("Your session expired. Please sign in again.");
    const detail = body.errors?.[0]?.message;
    throw new Error(detail || body.message || "The request failed. Please try again.");
  }
  return response.status === 204 ? null : response.json();
}

function showLogin(error = "") {
  $("admin-shell").hidden = true;
  $("bootstrap-panel").hidden = true;
  $("login-panel").hidden = false;
  closeModal("product-modal");
  closeModal("detail-modal");
  closeModal("admin-password-modal");
  message("login-error", error);
  window.ReactNativeWebView?.postMessage("admin-logout");
}
function showBootstrap() {
  $("admin-shell").hidden = true;
  $("login-panel").hidden = true;
  $("bootstrap-panel").hidden = false;
  $("bootstrap-email").focus();
}
async function showAdmin(email) {
  $("login-panel").hidden = true;
  $("bootstrap-panel").hidden = true;
  $("admin-shell").hidden = false;
  $("signed-in-as").textContent = email;
  try {
    await Promise.all([loadSetup(), loadCategories(), loadOverview()]);
    await openView(state.view);
  } catch (error) { message("page-error", error.message); }
}
async function loadSetup() {
  state.setup = await api("setup");
  const ready = state.setup.archive && state.setup.stock;
  message("setup-banner", ready ? "" :
    "Admin tables are missing. Run npm run db:setup for a fresh database, or see server/README.md for an existing database.");
  $("new-product").disabled = !state.setup.archive;
  $("review-drafts").disabled = !state.setup.archive;
}
async function loadOverview() {
  const [overview, received, drafts] = await Promise.all([
    api("overview"), api("orders?status=0&page=1"), api("products?visibility=draft&page=1")
  ]);
  $("products-count").textContent = overview.products;
  $("orders-count").textContent = overview.orders;
  $("active-orders-count").textContent = overview.activeOrders;
  $("customers-count").textContent = overview.customers;
  $("received-count").textContent = received.total;
  $("draft-count").textContent = drafts.total;
}
async function openView(view) {
  state.view = view;
  message("page-error");
  document.querySelectorAll(".view").forEach((element) => { element.hidden = element.id !== `view-${view}`; });
  document.querySelectorAll(".sidebar button").forEach((button) => {
    button.classList.toggle("selected", button.dataset.view === view);
  });
  try {
    if (view === "products") await loadProducts();
    else if (view === "orders") await loadOrders();
    else if (view === "customers") await loadCustomers();
    else if (view === "categories") await loadCategories();
    else if (view === "admins") await loadAdmins();
    else await loadOverview();
  } catch (error) { message("page-error", error.message); }
}

async function loadAdmins() {
  const admins = await api("admins");
  const body = $("admins-body");
  clear(body);
  if (!admins.length) { emptyRow(body, 3, "No administrators found"); return; }
  for (const admin of admins) {
    const row = document.createElement("tr");
    const controls = document.createElement("div");
    controls.className = "admin-actions";
    controls.append(action("Change password", () => {
      state.passwordTarget = admin;
      $("admin-password-title").textContent = `Change password for ${admin.email}`;
      $("admin-password-form").reset();
      message("admin-password-error");
      openModal("admin-password-modal");
    }));
    controls.append(action(admin.active ? "Deactivate" : "Activate", async () => {
      if (admin.active && !confirm(`Deactivate ${admin.email}? Their current sessions will end.`)) return;
      try {
        await api(`admins/${admin.id}/status`, { method: "PATCH",
          headers: { "Content-Type": "application/json" }, body: JSON.stringify({ active: !admin.active }) });
        message("admins-error");
        message("admins-notice", `${admin.email} ${admin.active ? "deactivated" : "activated"}.`);
        await loadAdmins();
      } catch (error) { message("admins-error", error.message); }
    }, admin.active ? "table-action danger-text" : "table-action"));
    row.append(cell(admin.email), cell(tag(admin.active ? "Active" : "Inactive", admin.active ? "active" : "danger")), cell(controls));
    body.append(row);
  }
}
function pagination(id, page, total, onChange) {
  const container = $(id);
  clear(container);
  const pages = Math.max(1, Math.ceil(total / 20));
  const previous = action("‹", () => onChange(page - 1));
  const next = action("›", () => onChange(page + 1));
  previous.disabled = page <= 1;
  next.disabled = page >= pages;
  container.append(previous, textElement("span", `${total} results · page ${page} of ${pages}`), next);
}

async function loadCategories() {
  state.categories = await api("categories");
  const body = $("categories-body");
  clear(body);
  for (const category of state.categories) {
    const row = document.createElement("tr");
    const controls = document.createElement("div");
    controls.append(action("Rename", () => editCategory(category)));
    const remove = action("Delete", () => deleteCategory(category));
    remove.disabled = Number(category.productCount) > 0;
    controls.append(remove);
    row.append(cell(category.name), cell(category.productCount), cell(controls));
    body.append(row);
  }
  if (!state.categories.length) emptyRow(body, 3, "No categories yet.");
  for (const select of [$("product-category-filter"), $("product-form").elements.namedItem("categoryId")]) {
    const selected = select.value;
    select.replaceChildren();
    if (select.id === "product-category-filter") select.append(new Option("All categories", ""));
    for (const category of state.categories) select.append(new Option(category.name, category.id));
    if (selected) select.value = selected;
    else if (select.id === "product-category-filter") select.value = "";
  }
}
async function editCategory(category) {
  const input = document.createElement("input");
  input.value = category.name;
  input.maxLength = 100;
  const form = document.createElement("form");
  form.className = "inline-form";
  const save = textElement("button", "Save", "primary");
  save.type = "submit";
  form.append(input, save);
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    try {
      await api(`categories/${category.id}`, { method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: input.value.trim() }) });
      closeModal("detail-modal");
      await loadCategories();
    } catch (error) { message("detail-error", error.message); }
  });
  showDetail("Rename category", [form]);
  input.focus();
}
async function deleteCategory(category) {
  if (!confirm(`Delete category "${category.name}"?`)) return;
  try { await api(`categories/${category.id}`, { method: "DELETE" }); await loadCategories(); }
  catch (error) { message("page-error", error.message); }
}

async function loadProducts() {
  const params = new URLSearchParams({ page: state.pages.products,
    query: $("product-search").value.trim(), visibility: $("product-visibility").value });
  if ($("product-category-filter").value) params.set("categoryId", $("product-category-filter").value);
  const data = await api(`products?${params}`);
  const body = $("products-body");
  clear(body);
  for (const product of data.items) {
    const row = document.createElement("tr");
    const identity = document.createElement("div");
    identity.className = "table-product";
    const copy = document.createElement("div");
    copy.append(textElement("strong", product.name), textElement("span", `#${product.id}`, "muted"));
    identity.append(photo(product.image), copy);
    row.append(cell(identity), cell(product.categoryName), cell(money(product.price)),
      cell(Number(product.stockTracked) ? `${product.stockTotal} left` : "Not tracked"),
      cell(Number(product.archived) ? tag("Draft") : tag("Published", "active")),
      cell(action("Manage", () => openProduct(product.id))));
    body.append(row);
  }
  if (!data.items.length) emptyRow(body, 6, "No products match these filters.");
  pagination("products-pagination", data.page, data.total, (page) => { state.pages.products = page; loadProducts().catch((error) => message("page-error", error.message)); });
}

function showDetail(title, content, actions = []) {
  $("detail-modal-title").textContent = title;
  message("detail-error");
  $("detail-content").replaceChildren(...content);
  $("detail-actions").replaceChildren(...actions);
  openModal("detail-modal");
}

function productFormValues() {
  const form = $("product-form");
  const field = (name) => form.elements.namedItem(name);
  return { name: field("name").value.trim(), categoryId: Number(field("categoryId").value),
    price: Number(field("price").value), color: field("color").value.trim(),
    material: field("material").value.trim(), description: field("description").value.trim(),
    isNew: field("isNew").checked, inCollection: field("inCollection").checked };
}
function fillProductForm(product) {
  const form = $("product-form");
  const field = (name) => form.elements.namedItem(name);
  field("name").value = product.name || "";
  field("categoryId").value = product.categoryId || "";
  field("price").value = product.price ?? "";
  field("color").value = product.color || "";
  field("material").value = product.material || "";
  field("description").value = product.description || "";
  field("isNew").checked = Boolean(Number(product.isNew));
  field("inCollection").checked = Boolean(Number(product.inCollection));
}
async function openProduct(id = null) {
  state.productId = id;
  message("product-error"); message("product-notice");
  $("product-form").reset();
  $("product-extras").hidden = !id;
  $("product-modal-title").textContent = id ? `Product #${id}` : "New product";
  openModal("product-modal");
  if (!id) return;
  try {
    const product = await api(`products/${id}`);
    fillProductForm(product);
    renderProductExtras(product);
  } catch (error) { message("product-error", error.message); }
}
function renderProductExtras(product) {
  const images = $("product-images");
  clear(images);
  for (const image of product.images) {
    const tile = document.createElement("div");
    tile.className = "image-tile";
    tile.append(photo(image.link));
    tile.append(action("Remove", async () => {
      if (!confirm("Remove this photo?")) return;
      try { await api(`products/${product.id}/images/${image.id}/${image.index}`, { method: "DELETE" }); await openProduct(product.id); }
      catch (error) { message("product-error", error.message); }
    }));
    images.append(tile);
  }
  if (!product.images.length) images.append(textElement("p", "No photos yet. Add one before publishing.", "hint"));
  const fields = $("stock-fields");
  clear(fields);
  const current = new Map((product.stock || []).map((item) => [String(item.size), Number(item.quantity)]));
  const sizes = [...new Set([...Array.from({ length: 11 }, (_, index) => String(index + 35)), ...current.keys()])];
  for (const size of sizes) {
    const label = textElement("label", size);
    const input = document.createElement("input");
    input.type = "number"; input.min = "0"; input.max = "1000000"; input.step = "1";
    input.value = current.get(size) ?? 0;
    input.dataset.size = size;
    label.append(input);
    fields.append(label);
  }
  $("save-stock").disabled = !state.setup.stock;
  $("stock-help").textContent = state.setup.stock ?
    product.stockTracked ? "Quantities are enforced at checkout. Saving replaces the current stock values." :
      "This product has no stock limits yet. Saving these sizes turns on stock tracking." :
    "Run the database setup before managing stock.";
  $("publish-product").disabled = !state.setup.archive;
  $("publish-product").textContent = Number(product.archived) ? "Publish product" : "Move to draft";
  $("publish-product").dataset.published = Number(product.archived) ? "true" : "false";
}

async function loadOrders() {
  const params = new URLSearchParams({ page: state.pages.orders, query: $("order-search").value.trim() });
  if ($("order-status").value) params.set("status", $("order-status").value);
  const data = await api(`orders?${params}`);
  const body = $("orders-body");
  clear(body);
  for (const order of data.items) {
    const row = document.createElement("tr");
    const customer = document.createElement("div");
    customer.append(textElement("strong", order.customerName || "Customer"), textElement("span", order.customerEmail, "muted"));
    row.append(cell(`#${order.id}`), cell(customer), cell(date(order.dateOrder)), cell(money(order.total)),
      cell(tag(statusNames[Number(order.status)] || "Unknown", Number(order.status) === 3 ? "danger" : Number(order.status) === 2 ? "active" : "")),
      cell(action("View", () => openOrder(order.id))));
    body.append(row);
  }
  if (!data.items.length) emptyRow(body, 6, "No orders match these filters.");
  pagination("orders-pagination", data.page, data.total, (page) => { state.pages.orders = page; loadOrders().catch((error) => message("page-error", error.message)); });
}
async function openOrder(id) {
  try {
    const order = await api(`orders/${id}`);
    const delivery = order.delivery && typeof order.delivery === "object" ? order.delivery : {};
    const items = section("Items");
    for (const item of order.items) {
      const row = document.createElement("div"); row.className = "detail-line";
      const copy = document.createElement("div");
      copy.append(textElement("strong", item.name || `Product #${item.productId}`),
        textElement("span", `Size ${item.size} · Qty ${item.quantity} · ${money(item.lineTotal)}`));
      row.append(photo(item.image), copy); items.append(row);
    }
    const actions = [];
    const changeStatus = (status, label, className) => action(label, async () => {
      if (status === 3 && !confirm(`Cancel order #${id}?`)) return;
      try {
        await api(`orders/${id}/status`, { method: "PATCH", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status }) });
        await Promise.all([loadOrders(), loadOverview()]);
        await openOrder(id);
      } catch (error) { message("detail-error", error.message); }
    }, className);
    if (Number(order.status) === 0) actions.push(changeStatus(1, "Mark on the way", "primary"));
    if (Number(order.status) === 1) actions.push(changeStatus(2, "Mark delivered", "primary"));
    if ([0, 1].includes(Number(order.status))) actions.push(changeStatus(3, "Cancel order", "danger-outline"));
    showDetail(`Order #${id}`, [
      section("Status", line(statusNames[Number(order.status)]), line(`Placed ${date(order.dateOrder)} · ${money(order.total)}`)),
      section("Customer", line(order.customerName), line(order.customerEmail), line(order.customerPhone)),
      section("Delivery", line(delivery.name || order.customerName), line(delivery.phone || order.customerPhone), line(delivery.address || order.customerAddress)),
      items
    ], actions);
  } catch (error) { message("page-error", error.message); }
}

async function loadCustomers() {
  const params = new URLSearchParams({ page: state.pages.customers, query: $("customer-search").value.trim() });
  const data = await api(`customers?${params}`);
  const body = $("customers-body");
  clear(body);
  for (const customer of data.items) {
    const row = document.createElement("tr");
    const identity = document.createElement("div");
    identity.append(textElement("strong", customer.name || "Customer"), textElement("span", customer.email, "muted"));
    row.append(cell(identity), cell(customer.phone || "—"), cell(customer.orderCount),
      cell(money(customer.amountSpent)), cell(action("View", () => openCustomer(customer.id))));
    body.append(row);
  }
  if (!data.items.length) emptyRow(body, 5, "No customers match this search.");
  pagination("customers-pagination", data.page, data.total, (page) => { state.pages.customers = page; loadCustomers().catch((error) => message("page-error", error.message)); });
}
async function openCustomer(id) {
  try {
    const customer = await api(`customers/${id}`);
    const orders = section("Recent orders");
    for (const order of customer.orders) {
      const row = document.createElement("div"); row.className = "detail-line";
      row.append(action(`#${order.id} · ${date(order.dateOrder)} · ${money(order.total)}`, () => openOrder(order.id)));
      orders.append(row);
    }
    if (!customer.orders.length) orders.append(line("No orders yet."));
    showDetail(customer.name || customer.email, [
      section("Contact", line(customer.email), line(customer.phone), line(customer.address)), orders
    ]);
  } catch (error) { message("page-error", error.message); }
}

function debounce(callback) {
  let timer;
  return () => { clearTimeout(timer); timer = setTimeout(callback, 300); };
}

$("bootstrap-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const password = form.elements.namedItem("password").value;
  if (password !== form.elements.namedItem("confirm").value) {
    message("bootstrap-error", "Passwords do not match.");
    return;
  }
  $("bootstrap-button").disabled = true;
  message("bootstrap-error");
  try {
    const account = await api("bootstrap", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: form.elements.namedItem("email").value.trim(), password }) });
    form.reset();
    await showAdmin(account.email);
  } catch (error) { message("bootstrap-error", error.message); }
  finally { $("bootstrap-button").disabled = false; }
});

$("create-admin-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const email = form.elements.namedItem("email").value.trim();
  $("create-admin-button").disabled = true;
  message("admins-error");
  message("admins-notice");
  try {
    await api("admins", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password: form.elements.namedItem("password").value }) });
    form.reset();
    message("admins-notice", `${email} can now sign in as an administrator.`);
    await loadAdmins();
  } catch (error) { message("admins-error", error.message); }
  finally { $("create-admin-button").disabled = false; }
});

$("admin-password-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const newPassword = form.elements.namedItem("newPassword").value;
  if (newPassword !== form.elements.namedItem("confirm").value) {
    message("admin-password-error", "Passwords do not match.");
    return;
  }
  $("admin-password-button").disabled = true;
  message("admin-password-error");
  try {
    await api(`admins/${state.passwordTarget.id}/password`, { method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPassword: form.elements.namedItem("currentPassword").value, newPassword }) });
    form.reset();
    const changedSelf = state.passwordTarget.email === $("signed-in-as").textContent;
    closeModal("admin-password-modal");
    if (changedSelf) showLogin("Password changed. Sign in again.");
    else message("admins-notice", `${state.passwordTarget.email}'s password was changed.`);
  } catch (error) { message("admin-password-error", error.message); }
  finally { $("admin-password-button").disabled = false; }
});

$("login-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  $("login-button").disabled = true;
  message("login-error");
  const form = event.currentTarget;
  try {
    const account = await api("login", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: form.elements.namedItem("email").value.trim(),
        password: form.elements.namedItem("password").value }) });
    form.elements.namedItem("password").value = "";
    await showAdmin(account.email);
  } catch (error) { showLogin(error.message); }
  finally { $("login-button").disabled = false; }
});
$("logout-button").addEventListener("click", async () => {
  try { await api("logout", { method: "POST" }); showLogin(); }
  catch (error) { message("page-error", error.message); }
});
document.querySelectorAll(".sidebar button").forEach((button) => {
  button.addEventListener("click", () => openView(button.dataset.view));
});
$("review-received").addEventListener("click", () => {
  $("order-status").value = "0";
  state.pages.orders = 1;
  openView("orders");
});
$("review-drafts").addEventListener("click", () => {
  $("product-visibility").value = "draft";
  state.pages.products = 1;
  openView("products");
});
document.querySelectorAll("[data-close]").forEach((button) => {
  button.addEventListener("click", () => closeModal(button.dataset.close));
});
document.addEventListener("keydown", (event) => {
  const modal = [$("admin-password-modal"), $("detail-modal"), $("product-modal")].find((item) => !item.hidden);
  if (!modal) return;
  if (event.key === "Escape") { closeModal(modal.id); return; }
  if (event.key !== "Tab") return;
  const controls = [...modal.querySelectorAll("button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled])")]
    .filter((item) => item.getClientRects().length > 0);
  if (!controls.length) return;
  const first = controls[0];
  const last = controls[controls.length - 1];
  if (!modal.contains(document.activeElement)) { event.preventDefault(); first.focus(); }
  else if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
  else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
});
$("new-product").addEventListener("click", () => openProduct());
$("product-search").addEventListener("input", debounce(() => { state.pages.products = 1; loadProducts().catch((error) => message("page-error", error.message)); }));
$("product-category-filter").addEventListener("change", () => { state.pages.products = 1; loadProducts().catch((error) => message("page-error", error.message)); });
$("product-visibility").addEventListener("change", () => { state.pages.products = 1; loadProducts().catch((error) => message("page-error", error.message)); });
$("order-search").addEventListener("input", debounce(() => { state.pages.orders = 1; loadOrders().catch((error) => message("page-error", error.message)); }));
$("order-status").addEventListener("change", () => { state.pages.orders = 1; loadOrders().catch((error) => message("page-error", error.message)); });
$("customer-search").addEventListener("input", debounce(() => { state.pages.customers = 1; loadCustomers().catch((error) => message("page-error", error.message)); }));
$("category-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    await api("categories", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: $("category-name").value.trim() }) });
    $("category-name").value = "";
    await loadCategories();
  } catch (error) { message("page-error", error.message); }
});
$("product-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  message("product-error"); message("product-notice");
  $("save-product").disabled = true;
  try {
    const id = state.productId;
    const result = await api(id ? `products/${id}` : "products", {
      method: id ? "PUT" : "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(productFormValues())
    });
    if (!id) await openProduct(result.id);
    message("product-notice", id ? "Product saved." : "Draft created. Add photos and stock before publishing.");
    await Promise.all([loadProducts(), loadOverview()]);
  } catch (error) { message("product-error", error.message); }
  finally { $("save-product").disabled = false; }
});
$("product-image-upload").addEventListener("change", async (event) => {
  const file = event.currentTarget.files?.[0];
  event.currentTarget.value = "";
  if (!file || !state.productId) return;
  if (file.size > 5 * 1024 * 1024) { message("product-error", "Choose an image smaller than 5 MB."); return; }
  try {
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader(); reader.onload = () => resolve(reader.result);
      reader.onerror = reject; reader.readAsDataURL(file);
    });
    await api(`products/${state.productId}/images`, { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ image: String(dataUrl).split(",")[1] }) });
    await openProduct(state.productId);
    message("product-notice", "Photo uploaded.");
    await loadProducts();
  } catch (error) { message("product-error", error.message); }
});
$("save-stock").addEventListener("click", async () => {
  if (!state.productId) return;
  const inputs = [...$("stock-fields").querySelectorAll("input[data-size]")];
  const sizes = inputs.map((input) => ({ size: input.dataset.size, quantity: Number(input.value) }));
  try {
    await api(`products/${state.productId}/stock`, { method: "PUT", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sizes }) });
    await openProduct(state.productId);
    message("product-notice", "Stock saved. Checkout now checks these quantities.");
    await loadProducts();
  } catch (error) { message("product-error", error.message); }
});
$("publish-product").addEventListener("click", async (event) => {
  if (!state.productId) return;
  const published = event.currentTarget.dataset.published === "true";
  try {
    await api(`products/${state.productId}/publish`, { method: "PUT", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ published }) });
    await openProduct(state.productId);
    message("product-notice", published ? "Product published." : "Product moved to drafts.");
    await Promise.all([loadProducts(), loadOverview()]);
  } catch (error) { message("product-error", error.message); }
});
$("delete-product").addEventListener("click", async () => {
  if (!state.productId || !confirm(`Delete product #${state.productId}? Products in orders, bags, or favorites cannot be deleted.`)) return;
  try {
    await api(`products/${state.productId}`, { method: "DELETE" });
    closeModal("product-modal");
    await Promise.all([loadProducts(), loadOverview()]);
  } catch (error) { message("product-error", error.message); }
});

api("me").then((account) => showAdmin(account.email)).catch(async () => {
  try {
    const setup = await api("bootstrap-status");
    if (setup.available) showBootstrap();
    else showLogin();
  } catch { showLogin("Database setup is required before admin sign-in."); }
});
