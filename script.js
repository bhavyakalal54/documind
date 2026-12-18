const fileInput = document.getElementById("fileInput");
const fileList = document.getElementById("fileList");
const emptyState = document.getElementById("emptyState");
const searchInput = document.getElementById("searchInput");
const sortSelect = document.getElementById("sortSelect");
const toast = document.getElementById("toast");
const previewModal = document.getElementById("previewModal");
let documents = [];
let activeFilter = "all";
let currentPreview = null;
let toastTimer;

// This starter version keeps file objects in memory for the current browser session.
// Refreshing or closing the tab clears the uploaded files.
const formatSize = bytes => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};
const fileKind = name => {
  const ext = name.split(".").pop().toLowerCase();
  if (ext === "pdf") return {type:"PDF", cls:"pdf", label:"PDF"};
  if (["png","jpg","jpeg","webp","gif"].includes(ext)) return {type:"Image", cls:"image", label:"IMG"};
  if (ext === "txt") return {type:"Text", cls:"txt", label:"TXT"};
  if (["doc","docx","xls","xlsx","ppt","pptx"].includes(ext)) return {type:"Document", cls:"doc", label:ext.toUpperCase().slice(0,3)};
  return {type:"File", cls:"doc", label:ext.toUpperCase().slice(0,3)};
};
function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2600);
}
function uploadFiles(fileArray) {
  const accepted = Array.from(fileArray).filter(file => {
    const ext = file.name.split(".").pop().toLowerCase();
    return ["pdf","txt","png","jpg","jpeg","webp","gif","doc","docx","xls","xlsx","ppt","pptx"].includes(ext);
  });
  if (!accepted.length) { showToast("Please choose a supported document."); return; }
  accepted.forEach(file => documents.unshift({
    id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`,
    file, name:file.name, size:file.size, type:fileKind(file.name),
    date:new Date(), starred:false, url:URL.createObjectURL(file)
  }));
  render();
  showToast(`${accepted.length} document${accepted.length > 1 ? "s" : ""} uploaded successfully.`);
}
function render() {
  const query = searchInput.value.trim().toLowerCase();
  let filtered = documents.filter(doc => {
    const matchesSearch = doc.name.toLowerCase().includes(query);
    const matchesFilter = activeFilter === "all" ||
      (activeFilter === "starred" && doc.starred) ||
      (activeFilter === "recent" && Date.now() - doc.date.getTime() < 7 * 86400000);
    return matchesSearch && matchesFilter;
  });
  const sort = sortSelect.value;
  filtered.sort((a,b) => sort === "oldest" ? a.date-b.date :
    sort === "name" ? a.name.localeCompare(b.name) :
    sort === "size" ? b.size-a.size : b.date-a.date);

  fileList.innerHTML = "";
  filtered.forEach(doc => {
    const row = document.createElement("div");
    row.className = "file-row";
    row.innerHTML = `
      <div class="file-name">
        <div class="file-icon ${doc.type.cls}">${doc.type.label}</div>
        <div class="file-title"><strong title="${escapeHTML(doc.name)}">${escapeHTML(doc.name)}</strong><small>${doc.type.type}</small></div>
      </div>
      <span class="file-type">${doc.type.type}</span>
      <span class="file-date">${doc.date.toLocaleDateString(undefined,{day:"2-digit",month:"short",year:"numeric"})}</span>
      <span class="file-size">${formatSize(doc.size)}</span>
      <div class="file-actions">
        <button class="icon-button ${doc.starred ? "starred" : ""}" data-action="star" data-id="${doc.id}" title="Favourite">${doc.starred ? "★" : "☆"}</button>
        <button class="icon-button" data-action="preview" data-id="${doc.id}" title="Preview">↗</button>
        <button class="icon-button" data-action="delete" data-id="${doc.id}" title="Delete">⌫</button>
      </div>`;
    row.addEventListener("dblclick", () => openPreview(doc.id));
    fileList.appendChild(row);
  });
  emptyState.hidden = filtered.length !== 0;
  fileList.hidden = filtered.length === 0;
  document.getElementById("totalStat").textContent = documents.length;
  document.getElementById("starStat").textContent = documents.filter(d=>d.starred).length;
  document.getElementById("typeStat").textContent = new Set(documents.map(d=>d.type.type)).size;
  document.getElementById("allCount").textContent = documents.length;
  document.getElementById("resultCount").textContent = `Showing ${filtered.length} of ${documents.length} document${documents.length===1?"":"s"}`;
}
function escapeHTML(value) {
  return value.replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
}
function openPreview(id) {
  const doc = documents.find(item => item.id === id);
  if (!doc) return;
  currentPreview = doc;
  document.getElementById("previewTitle").textContent = doc.name;
  document.getElementById("previewMeta").textContent = `${doc.type.type} · ${formatSize(doc.size)}`;
  const content = document.getElementById("previewContent");
  content.innerHTML = "";
  const ext = doc.name.split(".").pop().toLowerCase();
  if (ext === "pdf") {
    const iframe = document.createElement("iframe"); iframe.src = doc.url; content.appendChild(iframe);
  } else if (["png","jpg","jpeg","webp","gif"].includes(ext)) {
    const img = document.createElement("img"); img.src = doc.url; img.alt = doc.name; content.appendChild(img);
  } else if (ext === "txt") {
    const pre = document.createElement("pre");
    const reader = new FileReader();
    reader.onload = () => { pre.textContent = reader.result; };
    reader.readAsText(doc.file); content.appendChild(pre);
  } else {
    content.innerHTML = `<div class="preview-placeholder"><strong>Preview isn't available for this format yet.</strong>You can still download the original file.</div>`;
  }
  previewModal.hidden = false;
}
fileList.addEventListener("click", event => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const {action,id} = button.dataset;
  const doc = documents.find(item => item.id === id);
  if (!doc) return;
  if (action === "star") { doc.starred = !doc.starred; render(); showToast(doc.starred ? "Added to favourites." : "Removed from favourites."); }
  if (action === "preview") openPreview(id);
  if (action === "delete") {
    if (doc.url) URL.revokeObjectURL(doc.url);
    documents = documents.filter(item => item.id !== id);
    render(); showToast("Document deleted.");
  }
});
function triggerUpload(){ fileInput.click(); }
document.getElementById("uploadButton").addEventListener("click",triggerUpload);
document.getElementById("sidebarUpload").addEventListener("click",triggerUpload);
document.getElementById("browseButton").addEventListener("click",triggerUpload);
document.getElementById("emptyUpload").addEventListener("click",triggerUpload);
fileInput.addEventListener("change", event => { uploadFiles(event.target.files); fileInput.value=""; });
searchInput.addEventListener("input",render);
sortSelect.addEventListener("change",render);
document.querySelectorAll(".nav-link").forEach(button => button.addEventListener("click",() => {
  document.querySelectorAll(".nav-link").forEach(item=>item.classList.remove("active"));
  button.classList.add("active"); activeFilter=button.dataset.filter;
  const labels={all:"All documents",recent:"Recent",starred:"Favourites"};
  document.getElementById("breadcrumbName").textContent=labels[activeFilter];
  document.getElementById("sectionTitle").textContent=activeFilter==="all"?"Your documents":labels[activeFilter];
  render();
  document.getElementById("sidebar").classList.remove("open");
}));
const dropZone=document.getElementById("dropZone");
["dragenter","dragover"].forEach(type=>dropZone.addEventListener(type,event=>{event.preventDefault();dropZone.classList.add("dragover");}));
["dragleave","drop"].forEach(type=>dropZone.addEventListener(type,event=>{event.preventDefault();dropZone.classList.remove("dragover");}));
dropZone.addEventListener("drop",event=>uploadFiles(event.dataTransfer.files));
document.getElementById("typeFilter").addEventListener("click",()=>showToast("Use the search box to find a file by name."));
document.getElementById("menuToggle").addEventListener("click",()=>document.getElementById("sidebar").classList.toggle("open"));
document.getElementById("closePreview").addEventListener("click",()=>previewModal.hidden=true);
previewModal.addEventListener("click",event=>{if(event.target===previewModal)previewModal.hidden=true;});
document.getElementById("downloadPreview").addEventListener("click",()=>{
  if(!currentPreview)return;
  const link=document.createElement("a");link.href=currentPreview.url;link.download=currentPreview.name;link.click();
});
document.addEventListener("keydown",event=>{
  if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==="k"){event.preventDefault();searchInput.focus();}
  if(event.key==="Escape"){previewModal.hidden=true;document.getElementById("sidebar").classList.remove("open");}
});
render();
