let currentUser = 'زائر (تجريبي)';
let currentCodeId = 'GUEST';
let isAdmin = false;
let trialCount = 3;
let editingId = null;
let generatedCodes = [];
let archiveData = [];
let deferredPrompt;
let html5QrCode;

window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredPrompt = e; });
function installApp() {
    if (deferredPrompt) deferredPrompt.prompt();
    else alert('لتثبيت التطبيق:\n• أندرويد/حاسبة: من قائمة المتصفح (⋮) اختر "تثبيت التطبيق".\n• آيفون: اضغط مشاركة (⬆️) ثم "إضافة إلى الصفحة الرئيسية".');
}

function openModal(id) { document.getElementById(id).style.display = 'flex'; }
function closeModal(id) { document.getElementById(id).style.display = 'none'; }

function compressImage(base64Str, callback) {
    const img = new Image();
    img.src = base64Str;
    img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxW = 900;
        const scale = maxW / img.width;
        canvas.width = img.width > maxW ? maxW : img.width;
        canvas.height = img.width > maxW ? img.height * scale : img.height;
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        callback(canvas.toDataURL('image/jpeg', 0.75));
    };
}

function handleImageFile(event) {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function(e) {
        const rawData = e.target.result;
        const previewBox = document.getElementById('incomingPaperBox');
        updateQRCode(Math.floor(1000 + Math.random() * 9000));

        if (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")) {
            previewBox.innerHTML = `<div style="text-align:center; padding:25px; background:#eff6ff; border:2px dashed #3b82f6; border-radius:12px;"><div style="font-size:3rem;">📄</div><strong>${file.name}</strong><p style="font-size:0.8rem; color:#64748b;">تمت الأرشفة التلقائية لملف PDF</p></div>`;
            updateOfficialLetter();
            alert('تم استلام ملف PDF وتجهيز مسودة الرد الرسمية!');
            return;
        }

        previewBox.innerHTML = `<img src="${rawData}" style="width:100%; border-radius:8px; max-height:320px; object-fit:contain;">`;
        const letterBox = document.getElementById('officialLetterBody');
        letterBox.innerHTML = `<p style="color:#2563eb; font-weight:bold;">⏳ جاري قراءة الكتاب بالذكاء الاصطناعي وصياغة الرد الرسمي...</p>`;

        compressImage(rawData, async (lightBase64) => {
            try {
                const res = await fetch("/ai", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        imageBase64: lightBase64,
                        entityType: document.getElementById('entityType').value,
                        replyType: document.getElementById('replyType').value
                    })
                });
                const data = await res.json();
                if (data.success && data.replyText) letterBox.innerHTML = data.replyText.replace(/\n/g, "<br>");
                else updateOfficialLetter();
            } catch (err) { updateOfficialLetter(); }
        });
    };
    reader.readAsDataURL(file);
}

function updateQRCode(bookNum) {
    const verifyUrl = encodeURIComponent("https://pages.dev" + bookNum);
    document.getElementById('qrContainer').innerHTML = `<img src="https://qrserver.com{verifyUrl}" alt="QR" style="width:52px; height:52px;">`;
}

async function loadCloudData() {
    try {
        const codesSnap = await db.collection("codes").get();
        generatedCodes = codesSnap.docs.map(d => ({ docId: d.id, ...d.data() }));
        if (isAdmin) renderAdminTable();
        let ref = isAdmin ? db.collection("archives") : db.collection("archives").where("ownerCode", "==", currentCodeId);
        const archSnap = await ref.get();
        archiveData = archSnap.docs.map(d => ({ id: d.id, ...d.data() }));
    } catch (e) { console.log(e); }
}

function searchArchive() {
    const q = document.getElementById('archiveSearchInput').value.trim().toLowerCase();
    const notice = document.getElementById('archiveHiddenNotice');
    const wrapper = document.getElementById('archiveResultsWrapper');
    const tbody = document.querySelector('#archiveTable tbody');
    if (!q) { notice.style.display = 'block'; wrapper.style.display = 'none'; return; }

    const filtered = archiveData.filter(x => (x.num && x.num.toLowerCase().includes(q)) || (x.entity && x.entity.toLowerCase().includes(q)) || (x.address && x.address.toLowerCase().includes(q)));
    notice.style.display = 'none'; wrapper.style.display = 'block';
    if (!filtered.length) { tbody.innerHTML = `<tr><td colspan="4" style="text-align:center; color:#ef4444; padding:16px;">لا توجد نتائج مطابقة لبحثك!</td></tr>`; return; }

    tbody.innerHTML = filtered.map(item => `<tr><td><strong>${item.num}</strong></td><td>${item.entity}</td><td>${item.channel}<br><small style="color:#64748b;">${item.address}</small></td><td><div style="display:flex; flex-wrap:wrap; gap:4px;"><button class="btn" style="background:#3b82f6; color:white; padding:5px 8px; font-size:0.75rem;" onclick="previewRecord('${item.id}')">👁️ معاينة</button><button class="btn" style="background:#f59e0b; color:white; padding:5px 8px; font-size:0.75rem;" onclick="editRecord('${item.id}')">✏️ تعديل</button><button class="btn" style="background:#10b981; color:white; padding:5px 8px; font-size:0.75rem;" onclick="downloadRecord('${item.id}')">⬇️ تنزيل</button><button class="btn" style="background:#0f172a; color:white; padding:5px 8px; font-size:0.75rem;" onclick="printRecord('${item.id}')">🖨️ طباعة</button><button class="btn" style="background:#ef4444; color:white; padding:5px 8px; font-size:0.75rem;" onclick="deleteRecord('${item.id}')">🗑️ مسح</button></div></td></tr>`).join('');
}
async function approveAndSend() {
    const ch = document.getElementById('channelSelect').value;
    const addr = document.getElementById('recipientAddress').value;
    const letterContent = document.getElementById('officialLetterBody').innerHTML;
    if (editingId) {
        await db.collection("archives").doc(editingId).update({ channel: ch, address: addr, letterHtml: letterContent });
        await loadCloudData(); editingId = null;
        const btn = document.getElementById('submitActionBtn');
        btn.innerText = '✅ موافقة وإرسال وأرشفة نهائية'; btn.style.background = 'var(--success)';
        searchArchive(); return alert('تم حفظ التعديلات!');
    }
    if (currentUser === 'زائر (تجريبي)') {
        if (trialCount <= 0) { alert('انتهت المحاولات التجريبية!'); return openModal('loginModal'); }
        trialCount--; document.getElementById('planBadge').innerText = `وضع التجربة (متبقي ${trialCount} كتب)`;
    }
    const newNum = Math.floor(4512 + Math.random() * 500) + ' / 2026';
    await db.collection("archives").add({ num: newNum, entity: document.getElementById('entityType').options[document.getElementById('entityType').selectedIndex].text, channel: ch, address: addr, letterHtml: letterContent, user: currentUser, ownerCode: currentCodeId, createdAt: Date.now() });
    await loadCloudData();
    alert(`تم اعتماد الكتاب (${newNum}) وحفظه في السحابة!`);
}

window.onload = async function() {
    updateQRCode('4512');
    await loadCloudData();
};
