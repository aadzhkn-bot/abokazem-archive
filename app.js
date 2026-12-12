let currentUser = 'زائر (تجريبي)', currentCodeId = 'GUEST', isAdmin = false, trialCount = 3, editingId = null, generatedCodes = [], archiveData = [], deferredPrompt, html5QrCode;

const WORKER_URL = "/ai";

(function setupDynamicManifest() {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#0f172a';
    ctx.beginPath(); ctx.roundRect(0, 0, 512, 512, 115); ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.font = '900 145px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ARC', 256, 275);
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 36px Arial, sans-serif';
    ctx.fillText('ARCHIVE AI', 256, 355);
    const pngIcon = c.toDataURL('image/png');

    const manifest = {
        name: "نظام الأرشفة الذكي والرد التلقائي",
        short_name: "الأرشفة الذكية",
        start_url: window.location.origin + "/index.html",
        scope: window.location.origin + "/",
        display: "standalone",
        background_color: "#0f172a",
        theme_color: "#0f172a",
        icons: [
            { src: pngIcon, sizes: "512x512", type: "image/png", purpose: "any" },
            { src: pngIcon, sizes: "192x192", type: "image/png", purpose: "any" }
        ]
    };
    const blob = new Blob([JSON.stringify(manifest)], { type: 'application/manifest+json' });
    const link = document.querySelector('link[rel="manifest"]') || document.createElement('link');
    link.rel = 'manifest';
    link.href = URL.createObjectURL(blob);
    if (!link.parentNode) document.head.appendChild(link);
})();

window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
});

async function installApp() {
    if (deferredPrompt) {
        deferredPrompt.prompt();
        const { outcome } = await deferredPrompt.userChoice;
        if (outcome === 'accepted') deferredPrompt = null;
    } else {
        alert('لتثبيت التطبيق:\n• أندرويد/حاسبة: من قائمة المتصفح (⋮) اختر "تثبيت التطبيق" أو "الإضافة إلى الشاشة الرئيسية".\n• آيفون: اضغط مشاركة (⬆️) ثم "إضافة إلى الصفحة الرئيسية".');
    }
}

function openModal(id) { document.getElementById(id).style.display = 'flex'; }
function closeModal(id) { document.getElementById(id).style.display = 'none'; }

function compressImage(base64Str, callback) {
    const img = new Image();
    img.src = base64Str;
    img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxW = 1400;
        const scale = maxW / img.width;
        canvas.width = img.width > maxW ? maxW : img.width;
        canvas.height = img.width > maxW ? img.height * scale : img.height;
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        callback(canvas.toDataURL('image/jpeg', 0.85));
    };
}

async function pdfToImageBase64(arrayBuffer) {
    if (!window.pdfjsLib) {
        await new Promise((resolve, reject) => {
            const s = document.createElement('script');
            s.src = atob("aHR0cHM6Ly9jZG5qcy5jbG91ZGZsYXJlLmNvbS9hamF4L2xpYnMvcGRmLmpzLzMuMTEuMTc0L3BkZi5taW4uanM=");
            s.onload = () => {
                pdfjsLib.GlobalWorkerOptions.workerSrc = atob("aHR0cHM6Ly9jZG5qcy5jbG91ZGZsYXJlLmNvbS9hamF4L2xpYnMvcGRmLmpzLzMuMTEuMTc0L3BkZi53b3JrZXIubWluLmpz");
                resolve();
            };
            s.onerror = reject;
            document.head.appendChild(s);
        });
    }
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    const page = await pdf.getPage(1);
    const viewport = page.getViewport({ scale: 2.0 });
    const canvas = document.createElement('canvas');
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    await page.render({ canvasContext: canvas.getContext('2d'), viewport: viewport }).promise;
    return canvas.toDataURL('image/jpeg', 0.85);
}
async function sendToAI(imageBase64) {
    const letterBox = document.getElementById('officialLetterBody');
    letterBox.innerHTML = `<p style="color:#2563eb; font-weight:bold; text-align:center;">⏳ جاري قراءة الكتاب بالذكاء الاصطناعي وصياغة الرد الرسمي...</p>`;
    try {
        const entityEl = document.getElementById('entityType');
        const replyEl = document.getElementById('replyType');
        const res = await fetch(WORKER_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                imageBase64: imageBase64,
                entityType: entityEl ? entityEl.value : "gov",
                replyType: replyEl ? replyEl.value : "approve"
            })
        });
        const data = await res.json();
        if (data.success && data.replyText) {
            const lines = data.replyText.replace(/\*\*/g, '').split('\n').map(l => l.trim()).filter(l => l !== "");
            let formattedHtml = "";
            lines.forEach(line => {
                if (line.startsWith("إلى") || line.startsWith("الموضوع")) {
                    formattedHtml += `<div style="text-align:center; font-weight:800; font-size:1rem; margin-bottom:6px; color:#0f172a;">${line}</div>`;
                } else if (line.startsWith("مع التقدير")) {
                    formattedHtml += `<div style="text-align:left; font-weight:700; margin-top:16px; padding-left:20px;">${line}</div>`;
                } else if (line.startsWith("تحية طيبة")) {
                    formattedHtml += `<div style="text-align:right; font-weight:700; margin-top:10px; margin-bottom:4px;">${line}</div>`;
                } else {
                    formattedHtml += `<div style="text-align:justify; line-height:1.9; margin-bottom:8px;">${line}</div>`;
                }
            });
            letterBox.innerHTML = formattedHtml;
        } else {
            letterBox.innerHTML = `<p style="color:#ef4444;">⚠️ تعذر تحليل النص: ${data.error || 'تأكد من ربط AI في Cloudflare'}</p>`;
        }
    } catch (err) {
        letterBox.innerHTML = `<p style="color:#ef4444;">⚠️ فشل الاتصال بالخادم: ${err.message}</p>`;
    }
}

function handleImageFile(event) {
    const file = event.target.files[0];
    if (!file) return;
    const previewBox = document.getElementById('incomingPaperBox');
    updateQRCode(Math.floor(1000 + Math.random() * 9000));

    if (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")) {
        previewBox.innerHTML = `<div style="text-align:center; padding:20px; background:#eff6ff; border:2px dashed #3b82f6; border-radius:12px;"><div style="font-size:2.5rem;">📄</div><strong>${file.name}</strong><p style="font-size:0.8rem; color:#2563eb;">جاري تحويل صفحة PDF وقراءتها بالذكاء الاصطناعي...</p></div>`;
        const bufReader = new FileReader();
        bufReader.onload = async function(ev) {
            try {
                const pageImg = await pdfToImageBase64(ev.target.result);
                previewBox.innerHTML = `<img src="${pageImg}" style="width:100%; border-radius:8px; max-height:320px; object-fit:contain;">`;
                await sendToAI(pageImg);
            } catch (e) {
                previewBox.innerHTML = `<p style="color:#ef4444; text-align:center;">❌ فشل تحويل ملف PDF: ${e.message}</p>`;
            }
        };
        bufReader.readAsArrayBuffer(file);
        return;
    }

    const reader = new FileReader();
    reader.onload = function(e) {
        const rawData = e.target.result;
        previewBox.innerHTML = `<img src="${rawData}" style="width:100%; border-radius:8px; max-height:320px; object-fit:contain;">`;
        compressImage(rawData, async (lightBase64) => {
            await sendToAI(lightBase64);
        });
    };
    reader.readAsDataURL(file);
}

function updateQRCode(bookNum) {
    const container = document.getElementById('qrContainer');
    container.innerHTML = '';
    const verifyUrl = window.location.origin + "?doc=" + bookNum;
    if (window.QRCode) {
        new QRCode(container, { text: verifyUrl, width: 32, height: 32 });
    } else {
        const s = document.createElement('script');
        s.src = atob("aHR0cHM6Ly9jZG5qcy5jbG91ZGZsYXJlLmNvbS9hamF4L2xpYnMvcXJjb2RlanMvMS4wLjAvcXJjb2RlLm1pbi5qcw==");
        s.onload = () => new QRCode(container, { text: verifyUrl, width: 32, height: 32 });
        document.head.appendChild(s);
    }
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

    const filtered = archiveData.filter(x => 
        (x.num && x.num.toLowerCase().includes(q)) || 
        (x.entity && x.entity.toLowerCase().includes(q)) || 
        (x.address && x.address.toLowerCase().includes(q)) ||
        (x.letterHtml && x.letterHtml.toLowerCase().includes(q))
    );
    notice.style.display = 'none'; wrapper.style.display = 'block';
    if (!filtered.length) { tbody.innerHTML = `<tr><td colspan="4" style="text-align:center; color:#ef4444; padding:16px;">لا توجد نتائج مطابقة لبحثك!</td></tr>`; return; }

    tbody.innerHTML = filtered.map(item => `<tr><td><strong>${item.num}</strong></td><td>${item.entity}</td><td>${item.channel}<br><small style="color:#64748b;">${item.address}</small></td><td><div style="display:flex; flex-wrap:wrap; gap:4px;"><button class="btn" style="background:#3b82f6; color:white; padding:5px 8px; font-size:0.75rem;" onclick="previewRecord('${item.id}')">👁️ معاينة</button><button class="btn" style="background:#f59e0b; color:white; padding:5px 8px; font-size:0.75rem;" onclick="editRecord('${item.id}')">✏️ تعديل</button><button class="btn" style="background:#10b981; color:white; padding:5px 8px; font-size:0.75rem;" onclick="downloadRecord('${item.id}')">⬇️ تنزيل</button><button class="btn" style="background:#0f172a; color:white; padding:5px 8px; font-size:0.75rem;" onclick="printRecord('${item.id}')">🖨️ طباعة</button><button class="btn" style="background:#ef4444; color:white; padding:5px 8px; font-size:0.75rem;" onclick="deleteRecord('${item.id}')">🗑️ مسح</button></div></td></tr>`).join('');
}

function previewRecord(id) {
    const item = archiveData.find(x => x.id === id);
    if (!item) return;
    document.getElementById('previewModalBody').innerHTML = `
        <div style="display:flex; justify-content:space-between; border-bottom:2px solid #0f172a; padding-bottom:8px; margin-bottom:14px; font-size:0.85rem;">
            <div><strong>العدد:</strong> ${item.num}<br><strong>الجهة:</strong> ${item.entity}</div>
            <div style="text-align:left;"><strong>القناة:</strong> ${item.channel}<br><small>${item.address}</small></div>
        </div>
        <div style="background:#ffffff; padding:18px; border-radius:8px; border:1px solid #e2e8f0; text-align:right; direction:rtl;">
            ${item.letterHtml}
            <div style="display:flex; justify-content:flex-end; margin-top:16px; padding-top:8px; border-top:1px dashed #e2e8f0;">
                <div id="modalQrBox" style="padding:2px; background:#fff; border:1px solid #cbd5e1;" title="كود التحقق"></div>
            </div>
        </div>`;
    openModal('previewModal');
    if (window.QRCode) {
        new QRCode(document.getElementById('modalQrBox'), {
            text: window.location.origin + "?doc=" + item.num,
            width: 34,
            height: 34
        });
    }
}

function editRecord(id) {
    const item = archiveData.find(x => x.id === id);
    if (!item) return;
    editingId = id;
    document.getElementById('channelSelect').value = item.channel;
    document.getElementById('recipientAddress').value = item.address;
    document.getElementById('officialLetterBody').innerHTML = item.letterHtml;
    const btn = document.getElementById('submitActionBtn');
    btn.innerText = '💾 حفظ التعديلات على الكتاب المؤرشف'; btn.style.background = '#f59e0b';
    window.scrollTo({ top: 300, behavior: 'smooth' });
}

function downloadRecord(id) {
    const item = archiveData.find(x => x.id === id);
    if (!item) return;
    const blob = new Blob([`<html dir="rtl"><head><meta charset="UTF-8"><title>كتاب ${item.num}</title></head><body style="font-family:Arial; padding:30px; line-height:1.8;"><h2>${document.getElementById('letterOrgName').innerText}</h2><p><strong>العدد:</strong> ${item.num} | <strong>الجهة:</strong> ${item.entity}</p><hr>${item.letterHtml}</body></html>`], { type: 'text/html;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob); link.download = `كتاب_${item.num.replace(/\s|\//g, '_')}.html`; link.click();
}

function printRecord(id) {
    const item = archiveData.find(x => x.id === id);
    if (!item) return;
    const today = new Date().toLocaleDateString('en-GB');
    const qrImg = document.querySelector('#qrContainer img')?.src || document.querySelector('#qrContainer canvas')?.toDataURL() || '';
    const printWin = window.open('', '_blank');
    printWin.document.write(`<html dir="rtl"><head><title>طباعة كتاب ${item.num}</title><style>body{font-family:'Cairo',Arial; padding:40px; line-height:2;} .head{border-bottom:2px solid #000; padding-bottom:10px; margin-bottom:20px; display:flex; justify-content:space-between;} .foot-qr{margin-top:30px; display:flex; justify-content:flex-end;}</style></head><body><div class="head"><div><strong>${document.getElementById('letterOrgName').innerText}</strong><br>قسم الصادر والأرشفة</div><div style="text-align:left;"><strong>العدد:</strong> ${item.num}<br><strong>التاريخ:</strong> ${today}</div></div><div>${item.letterHtml}</div><div class="foot-qr">${qrImg ? `<img src="${qrImg}" width="36" height="36" style="border:1px solid #ccc; padding:2px;">` : ''}</div><script>window.onload=function(){window.print();window.close();}<\/script></body></html>`);
    printWin.document.close();
}
async function deleteRecord(id) {
    if (confirm('حذف الكتاب نهائياً؟')) {
        await db.collection("archives").doc(id).delete();
        archiveData = archiveData.filter(x => x.id !== id); searchArchive();
    }
}

function startQRScanner() {
    document.getElementById('qrScannerBox').style.display = 'block';
    html5QrCode = new Html5Qrcode("reader");
    html5QrCode.start({ facingMode: "environment" }, { fps: 10, qrbox: 200 }, (txt) => {
        document.getElementById('archiveSearchInput').value = txt.includes('doc=') ? txt.split('doc=')[1] : txt;
        searchArchive(); stopQRScanner();
    }).catch(() => { alert('تعذر فتح الكاميرا.'); stopQRScanner(); });
}

function stopQRScanner() {
    if (html5QrCode) html5QrCode.stop().then(() => document.getElementById('qrScannerBox').style.display = 'none').catch(() => document.getElementById('qrScannerBox').style.display = 'none');
    else document.getElementById('qrScannerBox').style.display = 'none';
}

function getExpiryTimestamp(d) {
    const now = Date.now();
    if (d === 'ساعة واحدة') return now + 3600000;
    if (d === 'يوم واحد') return now + 86400000;
    if (d === 'أسبوع واحد') return now + 604800000;
    if (d === 'شهر واحد') return now + 2592000000;
    if (d === 'سنة كاملة') return now + 31536000000;
    return 9999999999999;
}

function copySubCode(code, btn) {
    navigator.clipboard.writeText(code);
    const oldText = btn.innerText;
    btn.innerText = 'تم النسخ ✔️';
    setTimeout(() => { btn.innerText = oldText; }, 2000);
}

async function toggleCodeStatus(docId, currentPaused) {
    await db.collection("codes").doc(docId).update({ isPaused: !currentPaused });
    await loadCloudData();
}

async function deleteCode(docId) {
    if (confirm('هل تريد حذف هذا المشترك نهائياً؟')) {
        await db.collection("codes").doc(docId).delete();
        await loadCloudData();
    }
}

async function generateCode() {
    const duration = document.getElementById('codeDuration').value;
    const client = document.getElementById('newClientName').value.trim() || 'مشترك جديد';
    const randomCode = 'ARC-' + Math.random().toString(36).substring(2, 7).toUpperCase();
    await db.collection("codes").add({ code: randomCode, duration, client, expiresAt: getExpiryTimestamp(duration), isPaused: false });
    document.getElementById('newClientName').value = '';
    await loadCloudData();
    const box = document.getElementById('generatedCodeBox');
    box.style.display = 'block';
    box.innerHTML = `<div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;"><span>👤 ${client} | 🔑 <strong>${randomCode}</strong></span><button class="btn" style="background:#10b981; color:white; padding:5px 12px;" onclick="copySubCode('${randomCode}', this)">📋 نسخ الكود</button></div>`;
}

function renderAdminTable() {
    document.querySelector('#adminCodesTable tbody').innerHTML = generatedCodes.map(c => {
        const exp = Date.now() > c.expiresAt;
        const paused = c.isPaused === true;
        let statusBadge = paused ? '<span style="background:#fef3c7; color:#b45309; padding:3px 8px; border-radius:6px; font-weight:700;">موقوف ⏸️</span>' : exp ? '<span style="background:#fee2e2; color:#b91c1c; padding:3px 8px; border-radius:6px; font-weight:700;">منتهي ❌</span>' : '<span style="background:#d1fae5; color:#047857; padding:3px 8px; border-radius:6px; font-weight:700;">نشط ✅</span>';
        let toggleBtn = paused
            ? `<button class="btn" style="background:#10b981; color:white; padding:4px 8px; font-size:0.72rem;" onclick="toggleCodeStatus('${c.docId}', true)">▶️ تشغيل</button>`
            : `<button class="btn" style="background:#f59e0b; color:white; padding:4px 8px; font-size:0.72rem;" onclick="toggleCodeStatus('${c.docId}', false)">⏸️ إيقاف</button>`;
        return `<tr>
            <td><strong>${c.client}</strong></td>
            <td><code style="background:#f1f5f9; padding:2px 6px; border-radius:4px; font-weight:700;">${c.code}</code><br><button class="btn" style="background:#3b82f6; color:white; padding:2px 7px; font-size:0.7rem; margin-top:4px;" onclick="copySubCode('${c.code}', this)">📋 نسخ</button></td>
            <td>${c.duration}</td>
            <td>${statusBadge}<div style="display:flex; gap:4px; margin-top:5px;">${toggleBtn}<button class="btn" style="background:#ef4444; color:white; padding:4px 7px; font-size:0.72rem;" onclick="deleteCode('${c.docId}')">🗑️</button></div></td>
        </tr>`;
    }).join('');
}
async function activateAccount() {
    const name = document.getElementById('loginNameInput').value.trim();
    const code = document.getElementById('loginCodeInput').value.trim().toUpperCase();
    if (!code) return alert('يرجى إدخال رمز الدخول!');

    if (code === atob("QURNSU4yMDI2")) {
        isAdmin = true; currentUser = 'الإدارة العامة'; currentCodeId = 'ADMIN';
        document.getElementById('suspendedBanner').style.display = 'none';
        document.getElementById('mainWorkspaceArea').style.display = 'block';
        document.getElementById('adminPanel').style.display = 'block';
        document.getElementById('workspaceTitle').innerText = 'لوحة الإدارة الشاملة';
        document.getElementById('planBadge').innerText = 'حساب أدمن 👑';
        document.getElementById('loginCodeInput').value = '';
        await loadCloudData(); closeModal('loginModal'); return;
    }

    await loadCloudData();
    const found = generatedCodes.find(c => c.code === code);
    if (found) {
        const displayName = name || found.client;
        currentUser = displayName; currentCodeId = found.code; isAdmin = false;
        document.getElementById('workspaceTitle').innerText = displayName;
        document.getElementById('letterOrgName').innerText = displayName;
        document.getElementById('loginCodeInput').value = '';

        if (found.isPaused === true) {
            document.getElementById('planBadge').innerText = 'الحساب موقوف ⛔';
            document.getElementById('planBadge').style.background = 'rgba(239, 68, 68, 0.25)';
            document.getElementById('planBadge').style.color = '#fca5a5';
            document.getElementById('suspendedBanner').style.display = 'block';
            document.getElementById('mainWorkspaceArea').style.display = 'none';
            closeModal('loginModal');
            return;
        }

        if (Date.now() > found.expiresAt) return alert('عذراً، انتهت مدة صلاحية هذا الاشتراك!');

        document.getElementById('suspendedBanner').style.display = 'none';
        document.getElementById('mainWorkspaceArea').style.display = 'block';
        document.getElementById('planBadge').innerText = 'اشتراك مفعل ✔️';
        await loadCloudData(); closeModal('loginModal');
        alert('أهلاً بك، تم تفعيل النظام باسم: ' + displayName);
    } else {
        alert('رمز الدخول غير صحيح!');
    }
}

function updateRecipientPlaceholder() {
    const ch = document.getElementById('channelSelect').value;
    const inp = document.getElementById('recipientAddress');
    if (ch === 'إيميل رسمي') inp.value = 'studies@mohesr.gov.iq';
    else if (ch === 'تليجرام') inp.value = '@mohesr_official';
    else if (ch === 'هاتف / واتساب') inp.value = '07701234567';
    else inp.value = 'https://api.gov.iq';
}

function updateOfficialLetter() {
    const entityEl = document.getElementById('entityType');
    const replyEl = document.getElementById('replyType');
    const entity = entityEl ? entityEl.value : 'gov';
    const type = replyEl ? replyEl.value : 'approve';
    let toLine = entity === 'gov' ? 'إلى / الجهة المرسلة المحترمة' : entity === 'company' ? 'إلى / السادة إدارة الشركة المحترمون' : 'إلى / المواطن المحترم';
    let msg = type === 'approve' ? 'نؤيد لكم صحة صدور الوثيقة والموافقة أصولياً.' : type === 'reject' ? 'نعتذر عن إجابة طلبكم في الوقت الحاضر.' : 'نود إعلامكم بإحالة كتابكم للتدقيق.';
    document.getElementById('officialLetterBody').innerHTML = `<div style="text-align:center; font-weight:800; margin-bottom:6px;">${toLine}</div><div style="text-align:center; font-weight:800; margin-bottom:10px;">الموضوع / كتاب جوابي</div><div style="font-weight:700;">تحية طيبة...</div><div style="text-align:justify; line-height:1.9;">إشارة إلى كتابكم الوارد، ${msg}</div><div style="text-align:left; font-weight:700; margin-top:16px;">مع التقدير والاحترام...</div>`;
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
        if (trialCount === 0) { alert('انتهت المحاولات التجريبية!'); return openModal('loginModal'); }
        trialCount--; document.getElementById('planBadge').innerText = `وضع التجربة (متبقي ${trialCount} كتب)`;
    }
    const entityEl = document.getElementById('entityType');
    const entityText = entityEl ? entityEl.options[entityEl.selectedIndex].text : 'جهة رسمية';
    const newNum = Math.floor(4512 + Math.random() * 500) + ' / 2026';
    await db.collection("archives").add({ num: newNum, entity: entityText, channel: ch, address: addr, letterHtml: letterContent, user: currentUser, ownerCode: currentCodeId, createdAt: Date.now() });
    await loadCloudData();
    alert(`تم اعتماد الكتاب (${newNum}) وحفظه في السحابة!`);
}

window.onload = async function() {
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('./sw.js').catch(function() {});
    }
    const d = new Date();
    const todayStr = d.getFullYear() + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + String(d.getDate()).padStart(2, '0');
    const dateEl = document.getElementById('liveLetterDate');
    if (dateEl) dateEl.innerText = todayStr;
    updateQRCode('4512');
    await loadCloudData();
};
