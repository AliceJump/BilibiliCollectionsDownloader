/* ============================================================
   State
   ============================================================ */
const state = {
    allLinks: [], // { url: string, filename: string }
    totalActIds: 0, // 批量查询总数
    successActIds: 0, // 成功数
    failActIds: 0, // 失败数
};

/* ============================================================
   History (localStorage)
   ============================================================ */
function getHistory() {
    try {
        return JSON.parse(localStorage.getItem("bili_history") || "[]");
    } catch (_) { return []; }
}

function saveHistory(act_id, name) {
    var items = getHistory();
    // Remove duplicate if exists
    items = items.filter(function (i) { return i.act_id !== act_id; });
    items.unshift({ act_id: act_id, name: name || act_id, time: Date.now() });
    // Keep max 100
    if (items.length > 100) items = items.slice(0, 100);
    localStorage.setItem("bili_history", JSON.stringify(items));
    renderHistory();
}

function removeHistoryItem(act_id) {
    var items = getHistory().filter(function (i) { return i.act_id !== act_id; });
    localStorage.setItem("bili_history", JSON.stringify(items));
    renderHistory();
}

function clearHistory() {
    localStorage.removeItem("bili_history");
    renderHistory();
}

function closeFloatingPanels(exceptId) {
    [
        ["scan-panel", "scan-overlay"],
        ["dl-panel", "dl-overlay"],
        ["hist-panel", "hist-overlay"],
        ["fav-panel", "fav-overlay"],
    ].forEach(function (pair) {
        if (pair[0] === exceptId) return;
        var panel = document.getElementById(pair[0]);
        var overlay = document.getElementById(pair[1]);
        if (panel) panel.classList.remove("show");
        if (overlay) overlay.classList.remove("show");
    });
}

function toggleScan() {
    var panel = document.getElementById("scan-panel");
    var overlay = document.getElementById("scan-overlay");
    var show = !panel.classList.contains("show");
    if (show) closeFloatingPanels("scan-panel");
    panel.classList.toggle("show", show);
    overlay.classList.toggle("show", show);
}

function toggleDownload() {
    var panel = document.getElementById("dl-panel");
    var overlay = document.getElementById("dl-overlay");
    var show = !panel.classList.contains("show");
    if (show) closeFloatingPanels("dl-panel");
    panel.classList.toggle("show", show);
    overlay.classList.toggle("show", show);
    if (show) {
        // 同步下载类型选项
        document.getElementById("dl-chk-img").checked = document.getElementById("opt-img").checked;
        document.getElementById("dl-chk-vid").checked = document.getElementById("opt-vid").checked;
        document.getElementById("dl-chk-wm").checked = document.getElementById("opt-wm").checked;
        document.getElementById("dl-panel-status").textContent = "共 " + state.allLinks.length + " 个资源";
    }
}

function toggleHistory() {
    var panel = document.getElementById("hist-panel");
    var overlay = document.getElementById("hist-overlay");
    var show = !panel.classList.contains("show");
    if (show) closeFloatingPanels("hist-panel");
    panel.classList.toggle("show", show);
    overlay.classList.toggle("show", show);
    if (show) renderHistory();
}

function toggleFavorites() {
    var panel = document.getElementById("fav-panel");
    var overlay = document.getElementById("fav-overlay");
    var show = !panel.classList.contains("show");
    if (show) closeFloatingPanels("fav-panel");
    panel.classList.toggle("show", show);
    overlay.classList.toggle("show", show);
    if (show) renderFavorites();
}

function getFavorites() {
    try {
        return JSON.parse(localStorage.getItem("bili_favorites") || '{"collections":[],"cards":[]}');
    } catch (_) {
        return { collections: [], cards: [] };
    }
}

function saveFavorites(data) {
    localStorage.setItem("bili_favorites", JSON.stringify({
        collections: data.collections || [],
        cards: data.cards || [],
    }));
}

function isCollectionFavorite(actId) {
    return getFavorites().collections.some(function (item) { return String(item.act_id) === String(actId); });
}

function isCardFavorite(actId, cardName) {
    return getFavorites().cards.some(function (item) {
        return String(item.act_id) === String(actId) && item.card_name === cardName;
    });
}

function toggleCollectionFavorite(coll) {
    var data = getFavorites();
    var actId = String(coll.actId || "");
    var idx = data.collections.findIndex(function (item) { return String(item.act_id) === actId; });
    if (idx >= 0) {
        data.collections.splice(idx, 1);
        showToast("已取消活动收藏", false);
    } else {
        data.collections.unshift({ act_id: actId, name: coll.name || actId, time: Date.now() });
        showToast("已收藏活动", false);
    }
    saveFavorites(data);
    renderFavorites();
}

function toggleCardFavorite(coll, card) {
    var data = getFavorites();
    var actId = String(coll.actId || "");
    var cardName = card.card_name || "unnamed";
    var idx = data.cards.findIndex(function (item) {
        return String(item.act_id) === actId && item.card_name === cardName;
    });
    if (idx >= 0) {
        data.cards.splice(idx, 1);
        showToast("已取消卡片收藏", false);
    } else {
        data.cards.unshift({
            act_id: actId,
            collection_name: coll.name || actId,
            card_name: cardName,
            urls: card.links.map(function (link) { return { url: link.url, type: link.cls, ext: link.ext }; }),
            time: Date.now(),
        });
        showToast("已收藏卡片", false);
    }
    saveFavorites(data);
    renderFavorites();
}

function removeCollectionFavorite(actId) {
    var data = getFavorites();
    data.collections = data.collections.filter(function (item) {
        return String(item.act_id) !== String(actId);
    });
    saveFavorites(data);
    renderFavorites();
    syncFavoriteButtonsOnPage();
}

function removeCardFavorite(actId, cardName) {
    var data = getFavorites();
    data.cards = data.cards.filter(function (item) {
        return !(String(item.act_id) === String(actId) && item.card_name === cardName);
    });
    saveFavorites(data);
    renderFavorites();
    syncFavoriteButtonsOnPage();
}

function syncFavoriteButtonsOnPage() {
    document.querySelectorAll("[data-fav-coll]").forEach(function (btn) {
        var aid = btn.getAttribute("data-fav-coll");
        btn.classList.toggle("active", isCollectionFavorite(aid));
    });
    document.querySelectorAll("[data-fav-card]").forEach(function (btn) {
        var aid = btn.getAttribute("data-fav-act");
        var cname = btn.getAttribute("data-fav-card");
        btn.classList.toggle("active", isCardFavorite(aid, cname));
    });
}

function clearFavorites() {
    localStorage.removeItem("bili_favorites");
    renderFavorites();
    syncFavoriteButtonsOnPage();
    showNotice("已清空全部收藏", "ok");
}

function renderFavorites() {
    var list = document.getElementById("favorites-list");
    if (!list) return;
    var data = getFavorites();
    list.innerHTML = "";

    if (!data.collections.length && !data.cards.length) {
        list.innerHTML = '<div class="hist-empty">暂无收藏（点击合集或卡牌上的 ★ 即可收藏）</div>';
        return;
    }

    if (data.collections.length) {
        var sec1 = document.createElement("div");
        sec1.className = "fav-section-title";
        sec1.textContent = "活动收藏 (" + data.collections.length + ")";
        list.appendChild(sec1);

        data.collections.forEach(function (item) {
            var row = document.createElement("div");
            row.className = "fav-item";
            row.onclick = function () {
                closeFloatingPanels();
                historyQuery(String(item.act_id));
            };

            var body = document.createElement("div");
            body.className = "fav-item-body";
            body.innerHTML =
                '<div class="fav-item-name">' + escHtml(item.name || String(item.act_id)) + "</div>" +
                '<div class="fav-item-meta">act_id: ' + escHtml(String(item.act_id)) + "</div>";

            var delBtn = document.createElement("button");
            delBtn.type = "button";
            delBtn.className = "hist-item-del";
            delBtn.title = "取消收藏";
            delBtn.textContent = "✕";
            delBtn.onclick = function (e) {
                e.stopPropagation();
                removeCollectionFavorite(item.act_id);
            };

            row.appendChild(body);
            row.appendChild(delBtn);
            list.appendChild(row);
        });
    }

    if (data.cards.length) {
        var sec2 = document.createElement("div");
        sec2.className = "fav-section-title";
        sec2.textContent = "卡片收藏 (" + data.cards.length + ")";
        list.appendChild(sec2);

        data.cards.forEach(function (item) {
            var urls = Array.isArray(item.urls) ? item.urls : [];
            var imgEntry = urls.find(function (u) { return u && u.type === "dl-a-img" && u.url; });
            var firstEntry = urls[0] || null;
            // 视频绝不走服务器代理，只有图片才走 /api/proxy_img
            var openHref = "";
            if (firstEntry && firstEntry.url) {
                openHref = firstEntry.type === "dl-a-img"
                    ? (API_BASE + "/api/proxy_img?url=" + encodeURIComponent(firstEntry.url))
                    : firstEntry.url;
            }

            var row = document.createElement("div");
            row.className = "fav-item";
            row.onclick = function () {
                closeFloatingPanels();
                historyQuery(String(item.act_id));
            };

            if (imgEntry) {
                var thumb = document.createElement("img");
                thumb.className = "fav-thumb";
                thumb.loading = "lazy";
                thumb.src = API_BASE + "/api/proxy_img?url=" + encodeURIComponent(imgEntry.url);
                thumb.alt = item.card_name || "";
                row.appendChild(thumb);
            }

            var body = document.createElement("div");
            body.className = "fav-item-body";
            body.innerHTML =
                '<div class="fav-item-name">' + escHtml(item.card_name || "unnamed") + "</div>" +
                '<div class="fav-item-meta">' + escHtml(item.collection_name || "未知合集") + " · act_id: " + escHtml(String(item.act_id)) + "</div>" +
                (openHref ? '<a class="fav-item-link" href="' + escHtml(openHref) + '" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()">打开原资源 ↗</a>' : "");

            var delBtn = document.createElement("button");
            delBtn.type = "button";
            delBtn.className = "hist-item-del";
            delBtn.title = "取消收藏";
            delBtn.textContent = "✕";
            delBtn.onclick = function (e) {
                e.stopPropagation();
                removeCardFavorite(item.act_id, item.card_name);
            };

            row.appendChild(body);
            row.appendChild(delBtn);
            list.appendChild(row);
        });
    }
}

function renderHistory() {
    var list = document.getElementById("history-list");
    if (!list) return;
    var items = getHistory();
    if (!items.length) {
        list.innerHTML = '<div class="hist-empty">暂无查询记录</div>';
        return;
    }
    list.innerHTML = items.map(function (item) {
        return '<div class="hist-item" onclick="historyQuery(\'' + item.act_id + '\')">' +
            '<span class="hist-item-icon">📦</span>' +
            '<div class="hist-item-info">' +
            '<div class="hist-item-name">' + escHtml(item.name) + '</div>' +
            '<div class="hist-item-id">act_id: ' + item.act_id + '</div>' +
            '</div>' +
            '<span class="hist-item-del" onclick="event.stopPropagation();removeHistoryItem(\'' + item.act_id + '\')" title="删除">✕</span>' +
            '</div>';
    }).join("");
}

function historyQuery(act_id) {
    document.getElementById("act-id-input").value = act_id;
    startFetch();
}

/* ============================================================
   Pagination state
   ============================================================ */
const PAGE_CARD_LIMIT = 200; // 每页卡牌数量阈值

// page 数据结构：{ collections: [], cardCount: 0, fetched: false }
// 初始化时自动创建第 0 页
window._pages = [{ collections: [], cardCount: 0 }];
window._currentPageIdx = 0;
window._pendingActIds = [];   // 尚未取回的 act_id（下一页继续）
window._pendingOpts = null;   // 当前批次的 opts
window._isPageFetching = false; // 是否正在加载中

/* ============================================================
   Utility: parse comma-separated act_id list
   ============================================================ */
function parseActIds(raw) {
    if (!raw || !raw.trim()) return [];
    // 统一分隔符：中文逗号、顿号、分号、空格、换行 -> 英文逗号
    const normalized = raw
        .replace(/[；;]\s*|[，、]/g, ',')
        .replace(/[\s\n\r]+/g, ',')
        .replace(/,+/g, ',');
    const ids = normalized.split(',')
        .map(function (s) { return s.trim(); })
        .filter(function (s) { return s && /^\d+$/.test(s) && s !== '0'; });
    var seen = new Set();
    return ids.filter(function (id) {
        if (seen.has(id)) return false;
        seen.add(id);
        return true;
    });
}

/* ============================================================
   Toast notification (统一走顶部胶囊通知，不遮挡屏幕中心)
   ============================================================ */
function showToast(message, isError) {
    showNotice(escHtml(String(message || "")), isError ? "err" : "ok");
}

/* ============================================================
   QR code handling
   ============================================================ */
const qrInput = document.getElementById("qr-input");
const qrZone = document.getElementById("qr-zone");
const qrThumbs = document.getElementById("qr-thumbs");

qrInput.addEventListener("change", (e) => processQrFiles(e.target.files));

qrZone.addEventListener("dragover", (e) => {
    e.preventDefault();
    qrZone.classList.add("over");
});
qrZone.addEventListener("dragleave", () =>
    qrZone.classList.remove("over"),
);
qrZone.addEventListener("drop", (e) => {
    e.preventDefault();
    qrZone.classList.remove("over");
    processQrFiles(e.dataTransfer.files);
});

/**
 * Extract act_id from a raw string.
 * 1. If it's a URL with act_id/type=dlc&id in the query string, return it directly.
 * 2. If it's a bare number, return it directly.
 * 3. Otherwise (e.g. b23.tv short link), ask the backend to follow redirects
 *    and try extracting act_id from the final URL.
 */
async function extractActId(text) {
    text = text.trim();

    // Helper: extract act_id from URL, supporting both ?act_id= and ?type=dlc&id=
    function _getIdFromUrl(url) {
        let aid = url.searchParams.get("act_id");
        if (aid) return aid;
        // blackboard/activity?type=dlc&id=xxx
        if (url.searchParams.get("type") === "dlc") {
            aid = url.searchParams.get("id");
            if (aid) return aid;
        }
        return null;
    }

    // Direct URL with act_id / type=dlc params
    try {
        const actId = _getIdFromUrl(new URL(text));
        if (actId) return actId;
    } catch (_) { }
    // Bare number
    if (/^\d+$/.test(text)) return text;
    // HTTP(S) URL without direct act_id — may be a short link; resolve via backend
    if (/^https?:\/\//i.test(text)) {
        try {
            const res = await fetch(
                `${API_BASE}/api/resolve_url?url=${encodeURIComponent(text)}`,
            );
            const json = await res.json();
            if (json.code === 0 && json.url) {
                try {
                    const actId = _getIdFromUrl(new URL(json.url));
                    if (actId) return actId;
                } catch (_) { }
            }
        } catch (_) { }
    }
    return null;
}

function processQrFiles(files) {
    Array.from(files).forEach((file) => {
        const reader = new FileReader();
        reader.onload = (ev) => {
            const img = new Image();
            img.onload = async () => {
                const canvas = document.createElement("canvas");
                canvas.width = img.width;
                canvas.height = img.height;
                canvas.getContext("2d").drawImage(img, 0, 0);
                const imgData = canvas
                    .getContext("2d")
                    .getImageData(0, 0, img.width, img.height);
                const code = jsQR(imgData.data, imgData.width, imgData.height);

                // Add a "resolving…" placeholder badge while we await
                const thumb = document.createElement("div");
                thumb.className = "qr-thumb";
                const imgEl = document.createElement("img");
                imgEl.src = ev.target.result;
                thumb.appendChild(imgEl);
                const badge = document.createElement("div");
                badge.className = "qr-badge";
                badge.textContent = code ? "⏳ 解析中…" : "✗ 未识别";
                thumb.appendChild(badge);
                qrThumbs.appendChild(thumb);

                if (!code || !code.data) {
                    thumb.classList.add("fail");
                    return;
                }

                const actId = await extractActId(code.data);

                thumb.classList.add(actId ? "ok" : "fail");
                badge.textContent = actId ? "✓ act_id=" + actId : "✗ 无 act_id";

                if (actId) {
                    // 追加到已有 act_id 列表（去重）
                    var existing = parseActIds(document.getElementById("act-id-input").value);
                    if (existing.indexOf(actId) === -1) existing.push(actId);
                    document.getElementById("act-id-input").value = existing.join(", ");
                    startFetch();
                }
            };
            img.src = ev.target.result;
        };
        reader.readAsDataURL(file);
    });
}

/* ============================================================
   API
   ============================================================ */
async function fetchCollection(act_id, lottery_id, goods_id) {
    var url = `${API_BASE}/api/fetch?act_id=${encodeURIComponent(act_id)}&lottery_id=${encodeURIComponent(lottery_id)}`;
    if (goods_id) url += `&goods_id=${encodeURIComponent(goods_id)}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
}

var searchState = {
    keyword: "",
    page: 1,
    loading: false,
};

function toggleSearchDropdown(show) {
    var dropdown = document.getElementById("search-dropdown");
    if (dropdown) dropdown.classList.toggle("show", !!show);
}

async function searchCollections(reset) {
    if (searchState.loading) return;

    var input = document.getElementById("search-keyword");
    var resultsEl = document.getElementById("search-results");
    var hintEl = document.getElementById("search-hint");
    var moreWrap = document.getElementById("search-more-wrap");
    var btn = document.getElementById("btn-search");
    var moreBtn = document.getElementById("btn-search-more");
    if (!input || !resultsEl || !hintEl) return;

    var keyword = input.value.trim();
    if (!keyword) {
        hintEl.textContent = "请输入要搜索的收藏集名称。";
        hintEl.classList.add("err");
        resultsEl.innerHTML = "";
        if (moreWrap) moreWrap.style.display = "none";
        toggleSearchDropdown(true);
        return;
    }

    if (reset || keyword !== searchState.keyword) {
        searchState.keyword = keyword;
        searchState.page = 1;
        resultsEl.innerHTML = "";
        if (moreWrap) moreWrap.style.display = "none";
    }

    searchState.loading = true;
    hintEl.textContent = "正在搜索...";
    hintEl.classList.remove("err");
    toggleSearchDropdown(true);
    if (btn) btn.disabled = true;
    if (moreBtn) moreBtn.disabled = true;

    try {
        var url = API_BASE + "/api/search_collections?key_word=" + encodeURIComponent(searchState.keyword) + "&page=" + encodeURIComponent(searchState.page);
        var res = await fetch(url);
        var contentType = res.headers.get("Content-Type") || "";
        if (contentType.indexOf("application/json") === -1) {
            throw new Error("后端未返回 JSON，请刷新或重启后端服务");
        }
        var json = await res.json();
        if (!res.ok || json.code !== 0) {
            throw new Error(json.message || ("HTTP " + res.status));
        }

        var items = json.data || [];
        if (!items.length) {
            hintEl.textContent = searchState.page === 1 ? "未找到相关收藏集。" : "没有更多结果了。";
            if (moreWrap) moreWrap.style.display = "none";
            return;
        }

        renderSearchResults(items, searchState.page > 1);
        hintEl.textContent = "找到 " + items.length + " 条结果，点击结果可直接查询。";
        searchState.page += 1;
        if (moreWrap) moreWrap.style.display = items.length >= 9 ? "block" : "none";
    } catch (err) {
        hintEl.textContent = "搜索失败：" + (err.message || String(err));
        hintEl.classList.add("err");
    } finally {
        searchState.loading = false;
        if (btn) btn.disabled = false;
        if (moreBtn) moreBtn.disabled = false;
    }
}

function renderSearchResults(items, append) {
    var resultsEl = document.getElementById("search-results");
    if (!resultsEl) return;
    if (!append) resultsEl.innerHTML = "";

    items.forEach(function (item) {
        var card = document.createElement("button");
        card.type = "button";
        card.className = "search-item";
        card.onclick = function () { selectSearchResult(item.act_id); };

        var coverWrap = document.createElement("span");
        coverWrap.className = "search-cover";
        if (item.cover) {
            var img = document.createElement("img");
            img.src = API_BASE + "/api/proxy_img?url=" + encodeURIComponent(item.cover);
            img.alt = item.name || item.act_id;
            coverWrap.appendChild(img);
        } else {
            coverWrap.textContent = "🔎";
        }

        var info = document.createElement("span");
        info.className = "search-info";
        var name = document.createElement("span");
        name.className = "search-name";
        name.textContent = item.name || item.act_id;
        var meta = document.createElement("span");
        meta.className = "search-meta";
        meta.textContent = "act_id: " + item.act_id;
        info.appendChild(name);
        info.appendChild(meta);

        card.appendChild(coverWrap);
        card.appendChild(info);
        resultsEl.appendChild(card);
    });
}

function selectSearchResult(actId) {
    if (!actId) return;
    var input = document.getElementById("act-id-input");
    var existing = parseActIds(input.value);
    if (existing.indexOf(String(actId)) === -1) existing.push(String(actId));
    input.value = existing.join(", ");
    toggleSearchDropdown(false);
    switchInputTab("actid");
    startFetch();
}

/* ============================================================
   Parse API data
   ============================================================ */
function parseData(data, opts) {
    const name = data.name || "未知收藏集";
    const map = new Map(); // card_name → { card_name, links[] }

    function processCard(card) {
        if (!card) return;
        const cn = card.card_name || "unnamed";
        if (!map.has(cn)) map.set(cn, { card_name: cn, links: [] });
        const entry = map.get(cn);

        if (opts.img && card.card_img)
            entry.links.push({
                url: card.card_img,
                label: "🖼️",
                cls: "dl-a-img",
                ext: "png",
            });

        if (opts.vid && card.video_list && card.video_list[0])
            entry.links.push({
                url: card.video_list[0],
                label: "🎬",
                cls: "dl-a-vid",
                ext: "mp4",
            });

        if (
            opts.wm &&
            card.video_list_download &&
            card.video_list_download[0]
        )
            entry.links.push({
                url: card.video_list_download[0],
                label: "💧",
                cls: "dl-a-wm",
                ext: "mp4",
            });
    }

    // processCardTypeInfo handles the collect_infos path whose card_type_info object
    // uses a different schema from card_info: name/overview_image/content.animation/watermark_animations.
    function processCardTypeInfo(cti) {
        if (!cti) return;
        const cn = cti.name || "unnamed";
        if (!map.has(cn)) map.set(cn, { card_name: cn, links: [] });
        const entry = map.get(cn);

        const img =
            cti.overview_image ||
            (cti.content &&
                cti.content.animation &&
                cti.content.animation.animation_first_frame) ||
            null;
        if (opts.img && img)
            entry.links.push({
                url: img,
                label: "🖼️",
                cls: "dl-a-img",
                ext: "png",
            });

        const vid =
            (cti.content &&
                cti.content.animation &&
                cti.content.animation.animation_video_urls &&
                cti.content.animation.animation_video_urls[0]) ||
            null;
        if (opts.vid && vid)
            entry.links.push({
                url: vid,
                label: "🎬",
                cls: "dl-a-vid",
                ext: "mp4",
            });

        const wm =
            (cti.watermark_animations &&
                cti.watermark_animations[0] &&
                cti.watermark_animations[0].watermark_animation) ||
            null;
        if (opts.wm && wm)
            entry.links.push({
                url: wm,
                label: "💧",
                cls: "dl-a-wm",
                ext: "mp4",
            });
    }

    (data.item_list || []).forEach(
        (item) => item && processCard(item.card_info),
    );

    // Process collect_list rewards: each collect_info may have coupon images,
    // and rarely a card_type_info (which we already handle above).
    var cl = data.collect_list;
    if (cl) {
        var collectInfos = [];
        if (Array.isArray(cl)) {
            collectInfos = cl;
        } else if (typeof cl === "object") {
            collectInfos = cl.collect_infos || [];
        }
        collectInfos.forEach(function (c) {
            if (!c) return;
            // card_type_info path (rare)
            if (c.card_item && c.card_item.card_type_info) {
                processCardTypeInfo(c.card_item.card_type_info);
            }
            // Reward image path — each collect_info has its own image
            var rewardName = c.redeem_item_name || ("奖励");
            var typeName = c.redeem_item_type_name || "";
            var imgUrl = c.redeem_item_image || c.redeem_detail_image || "";
            if (opts.img && imgUrl) {
                // Use a separate map key prefix to avoid name collision with cards
                var key = "🎁 " + rewardName;
                if (!map.has(key)) map.set(key, { card_name: key, links: [] });
                var entry = map.get(key);
                entry.links.push({
                    url: imgUrl,
                    label: typeName ? "🖼️ " + typeName : "🖼️",
                    cls: "dl-a-img",
                    ext: "png",
                });
            }
            // Detail image (often same as main image, but sometimes different)
            var detailUrl = c.redeem_detail_image || "";
            if (opts.img && detailUrl && detailUrl !== imgUrl) {
                var key = "🎁 " + rewardName + " (详情)";
                if (!map.has(key)) map.set(key, { card_name: key, links: [] });
                map.get(key).links.push({
                    url: detailUrl,
                    label: "🖼️",
                    cls: "dl-a-img",
                    ext: "png",
                });
            }
        });
    }

    // Process _emoji_packages — emoji packages fetched via suit/benefit API
    var emojiPkgs = data._emoji_packages;
    if (emojiPkgs && Array.isArray(emojiPkgs) && emojiPkgs.length) {
        emojiPkgs.forEach(function (emo) {
            if (!emo || !emo.name) return;
            var emoKey = "😊 " + emo.name;
            if (!map.has(emoKey)) map.set(emoKey, { card_name: emoKey, links: [] });
            var entry = map.get(emoKey);
            var images = emo.images || {};
            if (opts.img && images.static) {
                entry.links.push({
                    url: images.static,
                    label: "🖼️ 静态",
                    cls: "dl-a-img",
                    ext: "png",
                });
            }
            if (opts.img && images.gif) {
                entry.links.push({
                    url: images.gif,
                    label: "🎞️ GIF",
                    cls: "dl-a-img",
                    ext: "gif",
                });
            }
            if (opts.img && images.webp) {
                entry.links.push({
                    url: images.webp,
                    label: "🖼️ WebP",
                    cls: "dl-a-img",
                    ext: "webp",
                });
            }
        });
    }

    return { name: name, cards: [...map.values()] };
}

/* ============================================================
   Progress helpers
   ============================================================ */
function setProgress(pct, text) {
    document.getElementById("prog-bar").style.width = pct + "%";
    document.getElementById("prog-text").textContent = text;
}
function showProgress() {
    document.getElementById("prog-wrap").classList.add("on");
}
function hideProgress() {
    document.getElementById("prog-wrap").classList.remove("on");
}

/* ============================================================
   Toast / Notification helpers
   ============================================================ */
var _noticeStack = [];

function showNotice(html, type) {
    var el = document.createElement("div");
    el.className = "float-notice" + (type ? " float-notice-" + type : "");
    el.innerHTML = html;
    document.body.appendChild(el);
    // 计算堆叠位置
    var idx = _noticeStack.length;
    var baseTop = 56 + idx * 48; // 每个通知间隔 48px
    el.style.top = baseTop + "px";
    _noticeStack.push(el);
    // 强制回流后添加 show class 触发动画
    void el.offsetWidth;
    el.classList.add("show");
    // 4 秒后自动移除
    setTimeout(function () {
        removeNotice(el);
    }, 4000);
    return el;
}

function removeNotice(el) {
    if (!el || !el.parentNode) return;
    el.classList.remove("show");
    var idx = _noticeStack.indexOf(el);
    if (idx !== -1) _noticeStack.splice(idx, 1);
    // 移除后重排后面通知的位置
    setTimeout(function () {
        if (el.parentNode) el.parentNode.removeChild(el);
        for (var i = idx; i < _noticeStack.length; i++) {
            var baseTop = 56 + i * 48;
            _noticeStack[i].style.top = baseTop + "px";
        }
    }, 300);
}

function clearAlerts() {
    // 移除所有浮动通知
    for (var i = _noticeStack.length - 1; i >= 0; i--) {
        removeNotice(_noticeStack[i]);
    }
}

// 兼容旧代码：addAlert 现在创建浮动通知而非内联 alert
function addAlert(cls, html) {
    var type = "";
    if (cls.indexOf("alert-ok") !== -1) type = "ok";
    else if (cls.indexOf("alert-err") !== -1) type = "err";
    else if (cls.indexOf("alert-warn") !== -1) type = "warn";
    showNotice(html, type);
}

/* ============================================================
   Render results
   ============================================================ */
function renderResults(collections) {
    const container = document.getElementById("results-body");
    container.innerHTML = "";
    state.allLinks = [];

    if (!collections.length) {
        container.innerHTML =
            '<div class="empty"><div class="icon">😕</div><p>未找到可下载内容</p></div>';
        return;
    }

    const safeName = (s) => s.replace(/[<>:"/\\|?*\s]/g, "_");

    for (const coll of collections) {
        const block = document.createElement("div");
        block.className = "coll-block card";

        // ── Header (点击切换折叠) ──
        const header = document.createElement("div");
        header.className = "coll-header";
        header.setAttribute("role", "button");
        header.setAttribute("tabindex", "0");
        header.setAttribute("aria-expanded", "true");

        const toggle = document.createElement("span");
        toggle.className = "coll-toggle";
        toggle.textContent = "▼";

        const nameSpan = document.createElement("span");
        nameSpan.className = "coll-name";
        nameSpan.textContent = coll.name;

        const subSpan = document.createElement("span");
        subSpan.className = "coll-sub";
        subSpan.textContent = "共 " + coll.cards.length + " 个卡牌";

        header.appendChild(toggle);
        header.appendChild(nameSpan);
        header.appendChild(subSpan);

        // ── 右上 B 站跳转链接 ──
        var link = document.createElement("a");
        link.className = "coll-link";
        link.href = "https://www.bilibili.com/h5/mall/digital-card/home?act_id=" + coll.actId;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.title = "在 B 站打开 " + coll.name;
        link.textContent = "🔗";
        block.appendChild(link);

        // ── Body (可折叠) ──
        const body = document.createElement("div");
        body.className = "coll-body";

        const list = document.createElement("div");
        list.className = "dl-list";

        for (const card of coll.cards) {
            const item = document.createElement("div");
            item.className = "dl-item";

            // 顶部：标题+tab
            const top = document.createElement("div");
            top.className = "dl-item-top";

            const nm = document.createElement("div");
            nm.className = "dl-item-name";
            nm.title = card.card_name;
            nm.textContent = card.card_name;
            top.appendChild(nm);

            // tabs
            const tabs = document.createElement("div");
            tabs.className = "dl-tabs";
            // 收集类型
            const types = [];
            for (const dl of card.links) {
                if (dl.cls === "dl-a-img" && !types.includes("img"))
                    types.push("img");
                if (dl.cls === "dl-a-vid" && !types.includes("vid"))
                    types.push("vid");
                if (dl.cls === "dl-a-wm" && !types.includes("wm"))
                    types.push("wm");
            }
            // tab标签
            const tabNames = { img: "🖼️", vid: "🎬", wm: "💧" };
            let activeType = types[0] || "img";
            types.forEach((type) => {
                const tab = document.createElement("div");
                tab.className = "dl-tab" + (type === activeType ? " active" : "");
                tab.textContent = tabNames[type] || type;
                tab.dataset.type = type;
                tab.onclick = () => {
                    activeType = type;
                    [...tabs.children].forEach((t) =>
                        t.classList.toggle("active", t.dataset.type === type),
                    );
                    renderPreview();
                };
                tabs.appendChild(tab);
            });
            top.appendChild(tabs);
            item.appendChild(top);

            // 预览区
            const preview = document.createElement("div");
            preview.className = "dl-preview";
            function renderPreview() {
                preview.innerHTML = "";
                let hasContent = false;
                // 去重：避免同一类型相同 URL 被渲染多次
                const seen = new Set();
                for (const dl of card.links) {
                    const key = (dl.cls || "") + "|" + (dl.url || "");
                    if (seen.has(key)) continue;
                    seen.add(key);

                    if (activeType === "img" && dl.cls === "dl-a-img") {
                        const img = document.createElement("img");
                        // 使用后端代理加载图片，避免浏览器长按保存为 HTML（代理需返回正确的 image/* Content-Type）
                        img.src = `${API_BASE}/api/proxy_img?url=${encodeURIComponent(dl.url)}`;
                        img.alt = "图片预览";
                        img.loading = "lazy";
                        img.referrerPolicy = "no-referrer";
                        preview.appendChild(img);
                        hasContent = true;
                    } else if (activeType === "vid" && dl.cls === "dl-a-vid") {
                        const video = document.createElement("video");
                        video.src = dl.url;
                        video.controls = true;
                        video.preload = "none";
                        preview.appendChild(video);
                        hasContent = true;
                    } else if (activeType === "wm" && dl.cls === "dl-a-wm") {
                        const video = document.createElement("video");
                        video.src = dl.url;
                        video.controls = true;
                        video.preload = "none";
                        preview.appendChild(video);
                        hasContent = true;
                    }
                }
                if (!hasContent) {
                    preview.innerHTML =
                        '<span style="color:#bbb;font-size:13px;">无可用预览</span>';
                }
            }
            renderPreview();
            item.appendChild(preview);

            for (const dl of card.links) {
                let filename = safeName(card.card_name);
                // 如果是带水印视频，文件名结尾加"水印"
                if (dl.cls === "dl-a-wm") {
                    filename += "-水印";
                }
                filename += "." + dl.ext;
                state.allLinks.push({
                    url: dl.url,
                    filename: filename,
                    type: dl.cls, // 标记类型
                    collectionFolder: safeName(coll.name || "未知合集"),
                });
            }

            list.appendChild(item);
        }

        body.appendChild(list);

        // ── 底部收起按钮 ──
        var collapseBtn = document.createElement("div");
        collapseBtn.className = "coll-bottom-btn";
        collapseBtn.textContent = "▲ 收起";
        body.appendChild(collapseBtn);

        block.appendChild(header);
        block.appendChild(body);

        // ── 切换折叠 ──
        const toggleCollapse = function () {
            var wasClosed = body.classList.contains("closed");
            if (wasClosed) {
                // 展开
                body.style.maxHeight = body.scrollHeight + "px";
                body.classList.remove("closed");
                toggle.classList.remove("collapsed");
                header.classList.remove("collapsed");
                header.setAttribute("aria-expanded", "true");
            } else {
                // 折叠
                body.style.maxHeight = body.scrollHeight + "px";
                void body.offsetHeight;
                body.classList.add("closed");
                body.style.maxHeight = "0";
                toggle.classList.add("collapsed");
                header.classList.add("collapsed");
                header.setAttribute("aria-expanded", "false");
            }
        };

        header.addEventListener("click", toggleCollapse);
        collapseBtn.addEventListener("click", function (e) { e.stopPropagation(); toggleCollapse(); });

        container.appendChild(block);

        // ── 初始高度：先挂到 DOM 再读取 scrollHeight，否则值为 0 ──
        void block.offsetHeight; // 强制回流确保布局已计算
        body.style.maxHeight = body.scrollHeight + "px";
    }

    if (state.allLinks.length > 0) {
        document.getElementById("btn-dl-all").style.display = "inline-flex";
        // 默认与上方选项同步
        document.getElementById("dl-chk-img").checked =
            document.getElementById("opt-img").checked;
        document.getElementById("dl-chk-vid").checked =
            document.getElementById("opt-vid").checked;
        document.getElementById("dl-chk-wm").checked =
            document.getElementById("opt-wm").checked;
    }

    updateActionButtons();
}

function updateActionButtons() {
    var hasLinks = state.allLinks.length > 0;
    var hasSucceeded = window._succeededActIds && window._succeededActIds.size > 0;
    var shareBtn = document.getElementById("btn-share");
    var clearBtn = document.getElementById("btn-clear");
    if (shareBtn) {
        shareBtn.classList.toggle("btn-available", !!hasSucceeded);
        shareBtn.disabled = !hasSucceeded;
    }
    if (clearBtn) {
        clearBtn.classList.toggle("ghost-available", !!hasLinks);
        clearBtn.disabled = !hasLinks;
    }
}

function escHtml(s) {
    return s
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

function isAppMode() {
    try {
        if (typeof window.pywebview !== "undefined") return true;
    } catch (e) { }
    try {
        const params = new URLSearchParams(location.search);
        if (params.get("app") === "1") return true;
    } catch (e) { }
    return false;
}

/* ============================================================
   Pagination helpers
   ============================================================ */

function getCurrentPageData() {
    return window._pages[window._currentPageIdx] || { collections: [], cardCount: 0 };
}

function getTotalPages() {
    return window._pages.length;
}

function updatePaginationUI() {
    var pagEl = document.getElementById("pagination");
    var infoEl = document.getElementById("page-info");
    var prevBtn = document.getElementById("btn-page-prev");
    var nextBtn = document.getElementById("btn-page-next");

    var curIdx = window._currentPageIdx;
    var totalPages = getTotalPages();
    var curPage = getCurrentPageData();
    var allDone = window._pendingActIds.length === 0 && !window._isPageFetching;

    if (totalPages <= 1 && allDone) {
        pagEl.style.display = "none";
        return;
    }

    pagEl.style.display = "flex";
    infoEl.textContent = "第 " + (curIdx + 1) + " / " + totalPages + " 页 (" +
        curPage.cardCount + " 张卡牌)" +
        (allDone ? "" : " — 点击「下一页」继续加载");

    prevBtn.disabled = curIdx === 0;
    nextBtn.disabled = window._isPageFetching;

    if (window._isPageFetching) {
        nextBtn.textContent = "⏳ 加载中…";
    } else if (curIdx === totalPages - 1 && window._pendingActIds.length > 0) {
        nextBtn.textContent = "下一页 ▶ (加载 " + window._pendingActIds.length + " 个)";
        nextBtn.disabled = false;
    } else if (allDone && curIdx === totalPages - 1) {
        nextBtn.textContent = "下一页 ▶";
        nextBtn.disabled = true;
    } else {
        nextBtn.textContent = "下一页 ▶";
    }
}

/* ============================================================
   Load progress line (compact, single line)
   ============================================================ */
function updateLoadProgress() {
    var el = document.getElementById("load-progress");
    if (!el) {
        el = document.createElement("div");
        el.id = "load-progress";
        el.className = "load-progress";
        var alerts = document.getElementById("alerts");
        alerts.insertBefore(el, alerts.firstChild);
    }
    var totalCards = 0;
    var totalColls = 0;
    for (var pi = 0; pi < window._pages.length; pi++) {
        var pg = window._pages[pi];
        totalCards += pg.cardCount;
        totalColls += pg.collections.length;
    }
    var pending = window._pendingActIds ? window._pendingActIds.length : 0;
    var text = "📦 已加载 " + totalColls + " 个收藏集 · " + totalCards + " 张卡牌";
    if (pending > 0) {
        text += " · 剩余 " + pending + " 个待加载";
    }
    el.textContent = text;
}

function renderCurrentPage() {
    var container = document.getElementById("results-body");
    container.innerHTML = "";
    state.allLinks = [];

    var pageData = getCurrentPageData();
    if (!pageData.collections.length) {
        container.innerHTML =
            '<div class="empty"><div class="icon">😕</div><p>此页暂无内容</p></div>';
        updatePaginationUI();
        updateActionButtons();
        return;
    }

    // 渲染当前页所有收藏集
    for (var ci = 0; ci < pageData.collections.length; ci++) {
        appendSingleBlock(container, pageData.collections[ci]);
    }

    updatePaginationUI();
    updateActionButtons();
}

async function nextPage() {
    var curIdx = window._currentPageIdx;
    var totalPages = getTotalPages();

    // 翻到下一页（如果存在）
    if (curIdx < totalPages - 1) {
        window._currentPageIdx++;
        renderCurrentPage();
    }

    // 如果有待加载的 act_id，自动启动加载
    if (window._pendingActIds.length > 0 && !window._isPageFetching) {
        await continueFetch();
    }
}

function prevPage() {
    if (window._currentPageIdx > 0) {
        window._currentPageIdx--;
        renderCurrentPage();
    }
}

/* ============================================================
   Append a single collection block to container
   ============================================================ */
function appendSingleBlock(container, coll) {
    if (!coll || !coll.cards) return;

    const block = document.createElement("div");
    block.className = "coll-block card";

    // ── Header Row (左侧折叠标题 + 右侧工具组) ──
    const headerRow = document.createElement("div");
    headerRow.className = "coll-header-row";

    const header = document.createElement("div");
    header.className = "coll-header";
    header.setAttribute("role", "button");
    header.setAttribute("tabindex", "0");
    header.setAttribute("aria-expanded", "true");

    const toggle = document.createElement("span");
    toggle.className = "coll-toggle";
    toggle.textContent = "▼";

    const nameSpan = document.createElement("span");
    nameSpan.className = "coll-name";
    nameSpan.title = coll.name || "";
    nameSpan.textContent = coll.name;

    const subSpan = document.createElement("span");
    subSpan.className = "coll-sub";
    subSpan.textContent = "共 " + coll.cards.length + " 张卡牌";

    header.appendChild(toggle);
    header.appendChild(nameSpan);
    header.appendChild(subSpan);

    // ── 右侧操作工具组 ──
    const toolbar = document.createElement("div");
    toolbar.className = "coll-toolbar";

    const favCollBtn = document.createElement("button");
    favCollBtn.type = "button";
    favCollBtn.className = "coll-tool-btn" + (isCollectionFavorite(coll.actId) ? " active" : "");
    favCollBtn.setAttribute("data-fav-coll", String(coll.actId || ""));
    favCollBtn.title = "收藏活动";
    favCollBtn.textContent = "★ 收藏";
    favCollBtn.onclick = function (e) {
        e.stopPropagation();
        toggleCollectionFavorite(coll);
        syncFavoriteButtonsOnPage();
    };
    toolbar.appendChild(favCollBtn);

    const dlCollBtn = document.createElement("button");
    dlCollBtn.type = "button";
    dlCollBtn.className = "coll-tool-btn";
    dlCollBtn.title = "仅打包下载当前合集";
    dlCollBtn.textContent = "⬇ 本合集";
    dlCollBtn.onclick = function (e) {
        e.stopPropagation();
        downloadSingleCollection(coll);
    };
    toolbar.appendChild(dlCollBtn);

    const link = document.createElement("a");
    link.className = "coll-tool-btn";
    link.href = "https://www.bilibili.com/h5/mall/digital-card/home?act_id=" + encodeURIComponent(coll.actId || "");
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.title = "在 B 站打开 " + coll.name;
    link.textContent = "🔗 B站";
    link.onclick = function (e) { e.stopPropagation(); };
    toolbar.appendChild(link);

    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.className = "coll-tool-btn danger";
    removeBtn.title = "从当前结果列表中移除本合集";
    removeBtn.textContent = "✕";
    removeBtn.onclick = function (e) {
        e.stopPropagation();
        removeCollectionBlock(coll, block);
    };
    toolbar.appendChild(removeBtn);

    headerRow.appendChild(header);
    headerRow.appendChild(toolbar);

    // ── Body ──
    const body = document.createElement("div");
    body.className = "coll-body";

    const safeName = (s) => String(s || "").replace(/[<>:"/\\|?*\s]/g, "_");

    var videoCardCount = 0;
    var rewardCardCount = 0;
    coll.cards.forEach(function (c) {
        var hasVid = c.links && c.links.some(function (l) { return l.cls === "dl-a-vid" || l.cls === "dl-a-wm"; });
        if (hasVid) videoCardCount++;
        if ((c.card_name || "").indexOf("🎁") === 0) rewardCardCount++;
    });

    const cardDomEntries = [];

    if (coll.cards.length >= 6) {
        const filterBar = document.createElement("div");
        filterBar.className = "coll-filter-bar";

        const pillsWrap = document.createElement("div");
        pillsWrap.className = "coll-filter-pills";

        let activeFilter = "all";
        let keywordFilter = "";

        function applyCollectionFilter() {
            cardDomEntries.forEach(function (entry) {
                var matchCat =
                    activeFilter === "all" ||
                    (activeFilter === "vid" && entry.hasVideo) ||
                    (activeFilter === "reward" && entry.isReward);
                var matchKw = !keywordFilter || entry.nameLower.indexOf(keywordFilter) !== -1;
                entry.el.classList.toggle("filtered-out", !(matchCat && matchKw));
            });
        }

        const pillDefs = [{ key: "all", label: "全部 (" + coll.cards.length + ")" }];
        if (videoCardCount > 0) pillDefs.push({ key: "vid", label: "🎬 含视频 (" + videoCardCount + ")" });
        if (rewardCardCount > 0) pillDefs.push({ key: "reward", label: "🎁 奖励 (" + rewardCardCount + ")" });

        pillDefs.forEach(function (def) {
            var pBtn = document.createElement("button");
            pBtn.type = "button";
            pBtn.className = "filter-pill" + (def.key === "all" ? " active" : "");
            pBtn.textContent = def.label;
            pBtn.onclick = function () {
                activeFilter = def.key;
                Array.from(pillsWrap.children).forEach(function (c) {
                    c.classList.toggle("active", c === pBtn);
                });
                applyCollectionFilter();
            };
            pillsWrap.appendChild(pBtn);
        });

        const searchInput = document.createElement("input");
        searchInput.type = "search";
        searchInput.className = "coll-filter-search";
        searchInput.placeholder = "筛选卡名…";
        searchInput.oninput = function () {
            keywordFilter = searchInput.value.trim().toLowerCase();
            applyCollectionFilter();
        };

        filterBar.appendChild(pillsWrap);
        filterBar.appendChild(searchInput);
        body.appendChild(filterBar);
    }

    const list = document.createElement("div");
    list.className = "dl-list";

    if (!coll.cards.length) {
        const emptyTip = document.createElement("div");
        emptyTip.className = "hist-empty";
        emptyTip.style.gridColumn = "1 / -1";
        emptyTip.textContent = "当前勾选的资源类型下没有匹配内容（可调整上方「包含资源」选项）";
        list.appendChild(emptyTip);
    }

    const lightboxCards = [];

    for (const card of coll.cards) {
        var isEmojiCard = card.card_name.indexOf("表情包") !== -1 || card.card_name.indexOf("表情") !== -1;

        if (isEmojiCard) {
            var emojiWrap = document.createElement("div");
            emojiWrap.className = "emoji-card";
            emojiWrap.style.display = "none";
            var emojiBody = document.createElement("div");
            emojiBody.className = "emoji-card-body";
            emojiBody.innerHTML = '<div class="emoji-loading">⏳ 解析表情包...</div>';
            emojiWrap.appendChild(emojiBody);
            list.appendChild(emojiWrap);
            loadEmojiCard(card, emojiBody, coll, block, emojiWrap);
        } else {
            const lbIdx = lightboxCards.length;
            lightboxCards.push(card);

            const item = document.createElement("div");
            item.className = "dl-item";

            const top = document.createElement("div");
            top.className = "dl-item-top";

            const headRow = document.createElement("div");
            headRow.className = "dl-item-head";

            const nm = document.createElement("div");
            nm.className = "dl-item-name";
            nm.title = card.card_name;
            nm.textContent = card.card_name;
            headRow.appendChild(nm);

            const cardActions = document.createElement("div");
            cardActions.className = "dl-card-actions";

            const types = [];
            for (const dl of card.links) {
                if (dl.cls === "dl-a-img" && !types.includes("img")) types.push("img");
                if (dl.cls === "dl-a-vid" && !types.includes("vid")) types.push("vid");
                if (dl.cls === "dl-a-wm" && !types.includes("wm")) types.push("wm");
            }
            const tabNames = { img: "🖼️", vid: "🎬", wm: "💧" };
            let activeType = types[0] || "img";

            const dlOneBtn = document.createElement("button");
            dlOneBtn.type = "button";
            dlOneBtn.className = "dl-single-btn";
            dlOneBtn.title = "直接下载当前预览资源";
            dlOneBtn.textContent = "⬇";
            dlOneBtn.onclick = function (e) {
                e.stopPropagation();
                downloadSingleResource(card, activeType, coll);
            };
            cardActions.appendChild(dlOneBtn);

            const favCardBtn = document.createElement("button");
            favCardBtn.type = "button";
            favCardBtn.className = "fav-card-btn" + (isCardFavorite(coll.actId, card.card_name) ? " active" : "");
            favCardBtn.setAttribute("data-fav-act", String(coll.actId || ""));
            favCardBtn.setAttribute("data-fav-card", card.card_name || "");
            favCardBtn.title = "收藏卡片";
            favCardBtn.textContent = "★";
            favCardBtn.onclick = function (e) {
                e.stopPropagation();
                toggleCardFavorite(coll, card);
                syncFavoriteButtonsOnPage();
            };
            cardActions.appendChild(favCardBtn);

            headRow.appendChild(cardActions);
            top.appendChild(headRow);

            const tabs = document.createElement("div");
            tabs.className = "dl-tabs";
            types.forEach((type) => {
                const tab = document.createElement("div");
                tab.className = "dl-tab" + (type === activeType ? " active" : "");
                tab.textContent = tabNames[type] || type;
                tab.dataset.type = type;
                tab.onclick = () => {
                    activeType = type;
                    [...tabs.children].forEach((t) =>
                        t.classList.toggle("active", t.dataset.type === type)
                    );
                    renderPreview();
                };
                tabs.appendChild(tab);
            });
            top.appendChild(tabs);
            item.appendChild(top);

            const preview = document.createElement("div");
            preview.className = "dl-preview";

            function renderPreview() {
                preview.innerHTML = "";
                preview.classList.remove("is-loading");
                let hasContent = false;
                const seen = new Set();
                for (const dl of card.links) {
                    const key = (dl.cls || "") + "|" + (dl.url || "");
                    if (seen.has(key)) continue;
                    seen.add(key);
                    if (activeType === "img" && dl.cls === "dl-a-img") {
                        preview.classList.add("is-loading");
                        const img = document.createElement("img");
                        img.src = `${API_BASE}/api/proxy_img?url=${encodeURIComponent(dl.url)}`;
                        img.alt = card.card_name || "图片预览";
                        img.title = "点击查看大图";
                        img.loading = "lazy";
                        img.referrerPolicy = "no-referrer";
                        img.onload = function () {
                            img.classList.add("loaded");
                            preview.classList.remove("is-loading");
                        };
                        img.onerror = function () {
                            img.classList.add("loaded");
                            preview.classList.remove("is-loading");
                        };
                        img.onclick = function () {
                            openLightbox(coll, lightboxCards, lbIdx, activeType);
                        };
                        preview.appendChild(img);
                        hasContent = true;
                    } else if (activeType === "vid" && dl.cls === "dl-a-vid") {
                        const video = document.createElement("video");
                        video.src = dl.url;
                        video.controls = true;
                        video.preload = "none";
                        preview.appendChild(video);
                        hasContent = true;
                    } else if (activeType === "wm" && dl.cls === "dl-a-wm") {
                        const video = document.createElement("video");
                        video.src = dl.url;
                        video.controls = true;
                        video.preload = "none";
                        preview.appendChild(video);
                        hasContent = true;
                    }
                }
                if (!hasContent) {
                    preview.innerHTML = '<span style="color:var(--sub);font-size:12px;">无可用预览</span>';
                }
            }
            renderPreview();
            item.appendChild(preview);

            for (const dl of card.links) {
                let filename = safeName(card.card_name);
                if (dl.cls === "dl-a-wm") {
                    filename += "-水印";
                }
                filename += "." + dl.ext;
                state.allLinks.push({
                    url: dl.url,
                    filename: filename,
                    type: dl.cls,
                    collectionFolder: safeName(coll.name || "未知合集"),
                });
            }
            list.appendChild(item);

            cardDomEntries.push({
                el: item,
                nameLower: (card.card_name || "").toLowerCase(),
                hasVideo: types.includes("vid") || types.includes("wm"),
                isReward: (card.card_name || "").indexOf("🎁") === 0,
            });
        }
    }

    body.appendChild(list);

    var collapseBtn = document.createElement("div");
    collapseBtn.className = "coll-bottom-btn";
    collapseBtn.textContent = "▲ 收起本合集";
    body.appendChild(collapseBtn);

    block.appendChild(headerRow);
    block.appendChild(body);

    var collapseTimer = null;
    const toggleCollapse = function () {
        if (collapseTimer) { clearTimeout(collapseTimer); collapseTimer = null; }
        var wasClosed = body.classList.contains("closed");
        if (wasClosed) {
            body.style.maxHeight = body.scrollHeight + "px";
            body.classList.remove("closed");
            toggle.classList.remove("collapsed");
            headerRow.classList.remove("collapsed");
            header.setAttribute("aria-expanded", "true");
            collapseTimer = setTimeout(function () {
                body.style.maxHeight = "";
                collapseTimer = null;
            }, 360);
        } else {
            body.style.maxHeight = body.scrollHeight + "px";
            void body.offsetHeight;
            body.classList.add("closed");
            body.style.maxHeight = "0";
            toggle.classList.add("collapsed");
            headerRow.classList.add("collapsed");
            header.setAttribute("aria-expanded", "false");
        }
    };
    header.addEventListener("click", toggleCollapse);
    header.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            toggleCollapse();
        }
    });
    collapseBtn.addEventListener("click", function (e) { e.stopPropagation(); toggleCollapse(); });

    container.appendChild(block);
}

/* ============================================================
   切换上方资源复选框时，直接基于内存缓存无感重绘（免重调 B 站 API）
   ============================================================ */
function getActiveMediaOpts() {
    return {
        img: document.getElementById("opt-img").checked,
        vid: document.getElementById("opt-vid").checked,
        wm: document.getElementById("opt-wm").checked,
    };
}

function onMediaOptionChange() {
    var opts = getActiveMediaOpts();
    document.getElementById("dl-chk-img").checked = opts.img;
    document.getElementById("dl-chk-vid").checked = opts.vid;
    document.getElementById("dl-chk-wm").checked = opts.wm;

    if (!window._allCollections || !window._allCollections.length) return;

    window._pendingOpts = opts;
    for (var pi = 0; pi < window._pages.length; pi++) {
        var pg = window._pages[pi];
        var count = 0;
        for (var ci = 0; ci < pg.collections.length; ci++) {
            var oldColl = pg.collections[ci];
            if (oldColl && oldColl._rawData) {
                var reparsed = parseData(oldColl._rawData, opts);
                oldColl.cards = reparsed.cards;
            }
            count += (oldColl && oldColl.cards) ? oldColl.cards.length : 0;
        }
        pg.cardCount = count;
    }
    renderCurrentPage();
    updateLoadProgress();
    document.getElementById("btn-dl-all").style.display = state.allLinks.length > 0 ? "inline-flex" : "none";
}

/* ============================================================
   Main: start fetch (支持智能输入：数字/链接直接查，关键词自动转搜索)
   ============================================================ */
async function startFetch() {
    var raw = document.getElementById("act-id-input").value.trim();
    if (!raw) {
        clearAlerts();
        addAlert("alert-warn", "⚠️ 请输入 act_id、分享链接，或直接输入活动名称搜索。");
        return;
    }

    // Try direct parsing first
    var actIds = parseActIds(raw);
    if (!actIds.length) {
        var looksLikeUrl = /^https?:\/\//i.test(raw) || /bilibili\.com|b23\.tv|bili2233\.cn/i.test(raw);
        if (looksLikeUrl) {
            var normalizedUrl = /^https?:\/\//i.test(raw) ? raw : ("https://" + raw);
            var single = await extractActId(normalizedUrl);
            if (single) actIds = parseActIds(single);
        } else {
            // 智能分流：非数字且非链接，自动切换到收藏集名称搜索
            switchInputTab("search");
            var searchInput = document.getElementById("search-keyword");
            if (searchInput) {
                searchInput.value = raw;
                searchCollections(true);
            }
            return;
        }
    }

    if (!actIds.length) {
        clearAlerts();
        addAlert("alert-warn", "⚠️ 未能从链接中识别出有效的 act_id，请检查链接或改用活动名称搜索。");
        return;
    }

    // 去重
    if (!window._queriedActIds) window._queriedActIds = new Set();
    var newActIds = actIds.filter(function (id) {
        if (window._queriedActIds.has(id)) return false;
        window._queriedActIds.add(id);
        return true;
    });

    if (!newActIds.length) {
        onMediaOptionChange();
        addAlert("alert-warn", "ℹ️ 这些 act_id 已在下方结果列表中（已按最新勾选同步）。");
        return;
    }

    window._batchSkippedCount = actIds.length - newActIds.length;

    var opts = {
        img: document.getElementById("opt-img").checked,
        vid: document.getElementById("opt-vid").checked,
        wm: document.getElementById("opt-wm").checked,
    };

    // ── 追加模式：不清空已有分页，新结果追加到最后一页 ──
    if (!window._pages || !window._pages.length) {
        window._pages = [{ collections: [], cardCount: 0 }];
        window._currentPageIdx = 0;
    } else {
        // 跳到最后一页，新结果追加到那里
        window._currentPageIdx = window._pages.length - 1;
    }
    window._pendingActIds = newActIds.slice(); // 剩余待取回的 act_id
    window._pendingOpts = opts;
    window._isPageFetching = false;

    // ── UI 准备 ──
    var btn = document.getElementById("btn-start");
    btn.disabled = true;
    showProgress();
    document.getElementById("results-wrap").classList.add("on");
    clearAlerts();
    // 不清空 results-body，已有内容保留
    document.getElementById("btn-dl-all").style.display = "none";
    document.getElementById("pagination").style.display = "none";

    // 累计：不清空已有集合
    if (!window._allCollections) window._allCollections = [];

    // 显示紧凑进度
    updateLoadProgress();
    // 开始加载第一页
    await continueFetch();
}

/* ============================================================
   continueFetch: 加载下一页 / 继续加载当前批次的剩余 act_id
   ============================================================ */
async function continueFetch() {
    if (window._isPageFetching) return;
    window._isPageFetching = true;

    var totalSteps = window._pendingActIds.length + window._allCollections.length;
    var opts = window._pendingOpts;
    var btn = document.getElementById("btn-start");

    // 当前页 —— 可能已经有上一页的部分数据（翻页回来时）
    var curPage = getCurrentPageData();
    // 如果当前页已有数据且不是最后一页，先翻到下一页
    if (curPage.collections.length > 0 && window._currentPageIdx < getTotalPages() - 1) {
        window._currentPageIdx++;
        curPage = getCurrentPageData();
    }

    state.totalActIds = window._pendingActIds.length;
    state.successActIds = 0;
    state.failActIds = 0;

    var pageFetchedCount = 0;

    // 逐个取回 act_id
    while (window._pendingActIds.length > 0) {
        var actId = window._pendingActIds[0];
        var doneSoFar = window._allCollections.length;
        var progressBase = 5 + (doneSoFar / totalSteps) * 85;

        setProgress(Math.round(progressBase), "正在查询分组：act_id=" + actId + " (" + (doneSoFar + 1) + "/" + totalSteps + ")…");

        // Step 1: get_params
        var allParams;
        try {
            var paramsRes = await fetch(API_BASE + "/api/get_params?act_id=" + encodeURIComponent(actId));
            var paramsJson = await paramsRes.json();
            if (paramsJson.code !== 0) {
                state.failActIds++;
                addAlert("alert-err", "❌ 分组查询失败 (act_id=" + escHtml(actId) + "): " + escHtml(String(paramsJson.message || paramsJson.code)));
                window._pendingActIds.shift();
                continue;
            }
            allParams = paramsJson.data || [];
        } catch (err) {
            state.failActIds++;
            addAlert("alert-err", "❌ 分组查询失败 (act_id=" + escHtml(actId) + "): " + escHtml(err.message || String(err)));
            window._pendingActIds.shift();
            continue;
        }

        if (!allParams.length) {
            state.failActIds++;
            addAlert("alert-warn", "⚠️ 未找到收藏集分组 (act_id=" + escHtml(actId) + ")，请确认是否正确。");
            window._pendingActIds.shift();
            continue;
        }

        // Step 2: 逐个 lottery group 取回
        var actSuccess = 0;
        var newCollectionsForAct = [];

        for (var li = 0; li < allParams.length; li++) {
            var p = allParams[li];
            var subProgress = progressBase + (li / allParams.length) * (85 / totalSteps);
            setProgress(Math.round(subProgress), "正在获取 act_id=" + p.act_id + " lottery_id=" + p.lottery_id + " (" + (doneSoFar + 1) + "/" + totalSteps + ")…");

            try {
                var fetchJson = await fetchCollection(p.act_id, p.lottery_id, p.goods_id);
                if (fetchJson.code !== 0) {
                    addAlert("alert-err", "❌ 收藏集获取失败 (act_id=" + escHtml(p.act_id) + "): " + escHtml(String(fetchJson.message || fetchJson.code)));
                } else {
                    var rawPayload = fetchJson.data || {};
                    var result = parseData(rawPayload, opts);
                    result.actId = p.act_id;
                    result.lotteryId = p.lottery_id;
                    result._rawData = rawPayload;
                    window._allCollections.push(result);
                    newCollectionsForAct.push(result);
                    actSuccess++;
                }
            } catch (err) {
                addAlert("alert-err", "❌ 获取失败 (act_id=" + escHtml(p.act_id) + "): " + escHtml(err.message || String(err)));
            }
        }

        // 从 pending 中移除当前 act_id
        window._pendingActIds.shift();
        pageFetchedCount++;

        if (actSuccess > 0) {
            state.successActIds++;
            if (!window._succeededActIds) window._succeededActIds = new Set();
            window._succeededActIds.add(actId);
            // 保存到查询历史（取第一个成功集合的名称）
            var firstName = "";
            for (var si = 0; si < newCollectionsForAct.length; si++) {
                if (newCollectionsForAct[si].name) {
                    firstName = newCollectionsForAct[si].name;
                    break;
                }
            }
            saveHistory(actId, firstName || actId);
        }

        // ── 立即显示刚加载的收藏集 ──
        if (newCollectionsForAct.length > 0) {
            var container = document.getElementById("results-body");
            // 如果是当前页第一次显示，且无更早页面（第0页）才清空，追加时不丢失已有内容
            if (curPage.collections.length === 0 && pageFetchedCount === 1 && window._currentPageIdx === 0) {
                container.innerHTML = "";
                state.allLinks = [];
            }

            for (var nci = 0; nci < newCollectionsForAct.length; nci++) {
                var newColl = newCollectionsForAct[nci];
                curPage.collections.push(newColl);
                curPage.cardCount += newColl.cards.length;
                appendSingleBlock(container, newColl);
            }
            // 更新紧凑进度条
            updateLoadProgress();

            updateActionButtons();
        }

        // ── 判断是否达到分页阈值 ──
        // 当前收藏集已完整加载完毕，现在判断总卡牌是否 ≥ 200
        if (curPage.cardCount >= PAGE_CARD_LIMIT && window._pendingActIds.length > 0) {
            // 达到了阈值且还有剩余 act_id → 停在此页，显示分页
            var summaryParts = [];
            summaryParts.push("第 " + (getTotalPages()) + " 页已达 " + curPage.cardCount + " 张卡牌");
            summaryParts.push("剩余 " + window._pendingActIds.length + " 个 act_id 待加载");
            addAlert("alert-info", "📄 " + summaryParts.join("，") + "，点击「下一页」继续");
            break;
        }
    }

    // 调整计数
    state.failActIds = state.totalActIds - state.successActIds;
    if (state.failActIds < 0) state.failActIds = 0;

    // 汇总信息
    var totalCollections = window._allCollections.length;
    var summaryParts2 = [];
    if (window._batchSkippedCount > 0) {
        summaryParts2.push("跳过 " + window._batchSkippedCount + " 个（已存在）");
    }
    summaryParts2.push("本次查询 " + state.totalActIds + " 个 act_id");
    summaryParts2.push("成功 " + state.successActIds + " 个");
    if (state.failActIds > 0) summaryParts2.push("失败 " + state.failActIds + " 个");
    summaryParts2.push("累计共 " + totalCollections + " 个收藏集");
    addAlert(state.failActIds > 0 ? "alert-warn" : "alert-ok", summaryParts2.join("，"));

    // 更新进度
    setProgress(100, "完成");
    setTimeout(hideProgress, 900);

    window._isPageFetching = false;
    btn.disabled = false;

    // 如果还有待加载，新建下一页
    if (window._pendingActIds.length > 0) {
        window._pages.push({ collections: [], cardCount: 0 });
    }

    // 显示/隐藏下载全部按钮
    if (state.allLinks.length > 0) {
        document.getElementById("btn-dl-all").style.display = "inline-flex";
        document.getElementById("dl-chk-img").checked =
            document.getElementById("opt-img").checked;
        document.getElementById("dl-chk-vid").checked =
            document.getElementById("opt-vid").checked;
        document.getElementById("dl-chk-wm").checked =
            document.getElementById("opt-wm").checked;
    }

    updatePaginationUI();
}

/* ============================================================
   单卡下载 / 单合集独立打包 / 全合集打包（视频一律浏览器直连 B 站 CDN）
   ============================================================ */
function removeCollectionBlock(coll, blockEl) {
    if (!coll) return;
    if (window._allCollections) {
        window._allCollections = window._allCollections.filter(function (c) { return c !== coll; });
    }
    for (var pi = 0; pi < window._pages.length; pi++) {
        var pg = window._pages[pi];
        var idx = pg.collections.indexOf(coll);
        if (idx !== -1) {
            pg.collections.splice(idx, 1);
            pg.cardCount = Math.max(0, pg.cardCount - (coll.cards ? coll.cards.length : 0));
        }
    }
    var stillHasAct = window._allCollections && window._allCollections.some(function (c) {
        return String(c.actId) === String(coll.actId);
    });
    if (!stillHasAct && window._queriedActIds) {
        window._queriedActIds.delete(String(coll.actId));
        if (window._succeededActIds) window._succeededActIds.delete(String(coll.actId));
    }
    if (blockEl && blockEl.parentNode) {
        blockEl.parentNode.removeChild(blockEl);
    }
    var pageData = getCurrentPageData();
    var safeName = function (s) { return String(s || "").replace(/[<>:"/\\|?*\s]/g, "_"); };
    state.allLinks = [];
    pageData.collections.forEach(function (c) {
        (c.cards || []).forEach(function (card) {
            var isEmoji = card.card_name.indexOf("表情包") !== -1 || card.card_name.indexOf("表情") !== -1;
            if (isEmoji) return;
            (card.links || []).forEach(function (dl) {
                var fn = safeName(card.card_name) + (dl.cls === "dl-a-wm" ? "-水印" : "") + "." + dl.ext;
                state.allLinks.push({
                    url: dl.url,
                    filename: fn,
                    type: dl.cls,
                    collectionFolder: safeName(c.name || "未知合集"),
                });
            });
        });
    });
    updateLoadProgress();
    updateActionButtons();
    document.getElementById("btn-dl-all").style.display = state.allLinks.length > 0 ? "inline-flex" : "none";
    showNotice("已移除合集：" + escHtml(coll.name || String(coll.actId)), "ok");
}

async function downloadSingleResource(card, activeType, coll) {
    if (!card || !card.links || !card.links.length) return;
    var clsMap = { img: "dl-a-img", vid: "dl-a-vid", wm: "dl-a-wm" };
    var targetCls = clsMap[activeType] || "dl-a-img";
    var dl = card.links.find(function (l) { return l.cls === targetCls; }) || card.links[0];
    if (!dl || !dl.url) return;

    var safeName = function (s) { return String(s || "").replace(/[<>:"/\\|?*\s]/g, "_"); };
    var filename = safeName(card.card_name || "resource") + (dl.cls === "dl-a-wm" ? "-水印" : "") + "." + (dl.ext || "bin");

    if (dl.cls === "dl-a-img") {
        try {
            setZipProgress("正在下载图片：" + filename, false, 45);
            var proxyUrl = API_BASE + "/api/proxy_img?url=" + encodeURIComponent(dl.url);
            var resp = await fetch(proxyUrl);
            if (!resp.ok) throw new Error("HTTP " + resp.status);
            var blob = await resp.blob();
            saveAs(blob, filename);
            setZipProgress("✅ 已保存：" + filename, false, 100);
        } catch (err) {
            setZipProgress("下载失败：" + (err.message || err), true);
        }
    } else {
        // 视频绝不走服务器，纯浏览器直连 B 站 CDN
        try {
            setZipProgress("正在从 B 站直连下载视频：" + filename, false, 35);
            var vResp = await fetch(dl.url);
            if (!vResp.ok) throw new Error("HTTP " + vResp.status);
            var vBlob = await vResp.blob();
            saveAs(vBlob, filename);
            setZipProgress("✅ 视频已保存：" + filename, false, 100);
        } catch (_) {
            window.open(dl.url, "_blank", "noopener,noreferrer");
            setZipProgress("已在新标签打开视频直链", false, 100);
        }
    }
}

async function downloadSingleCollection(coll) {
    if (!coll || !coll.cards || !coll.cards.length) {
        showNotice("当前合集没有可下载的资源", "warn");
        return;
    }
    var safeName = function (s) { return String(s || "").replace(/[<>:"/\\|?*\s]/g, "_"); };
    var collLinks = [];
    coll.cards.forEach(function (card) {
        (card.links || []).forEach(function (dl) {
            var fn = safeName(card.card_name) + (dl.cls === "dl-a-wm" ? "-水印" : "") + "." + dl.ext;
            collLinks.push({
                url: dl.url,
                filename: fn,
                type: dl.cls,
                collectionFolder: safeName(coll.name || "未知合集"),
            });
        });
    });
    var opts = getActiveMediaOpts();
    await downloadLinksAsZip(collLinks, opts, coll.name || "B站收藏集", false);
}

async function downloadAll() {
    document.getElementById("dl-panel").classList.remove("show");
    document.getElementById("dl-overlay").classList.remove("show");

    if (!state.allLinks.length) return;

    const opts = {
        img: document.getElementById("dl-chk-img").checked,
        vid: document.getElementById("dl-chk-vid").checked,
        wm: document.getElementById("dl-chk-wm").checked,
    };
    const multiColl = Array.isArray(window._allCollections) && window._allCollections.length > 1;
    let baseName = "B站收藏集";
    if (window._allCollections && window._allCollections.length === 1) {
        baseName = window._allCollections[0].name || baseName;
    } else if (multiColl) {
        baseName = `B站收藏集_${window._allCollections.length}个合集`;
    }
    await downloadLinksAsZip(state.allLinks, opts, baseName, multiColl);
}

async function downloadLinksAsZip(sourceLinks, opts, baseZipName, hasMultipleCollections) {
    setZipProgress("准备下载...", false, 2);

    try {
        const typeMap = {
            "dl-a-img": !!opts.img,
            "dl-a-vid": !!opts.vid,
            "dl-a-wm": !!opts.wm,
        };

        const seen = new Set();
        const links = sourceLinks.filter((link) => {
            if (!typeMap[link.type]) return false;
            let normalizedUrl = link.url;
            if (link.type === "dl-a-vid" || link.type === "dl-a-wm") {
                normalizedUrl = link.url.split("?")[0];
            }
            const key = (link.collectionFolder || "未知合集") + "|" + link.type + "|" + normalizedUrl;
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
        });

        if (!links.length) {
            setZipProgress("请至少选择一种包含资源的下载类型", true);
            return;
        }

        const typeFolderMap = {
            "dl-a-img": "img",
            "dl-a-vid": "video",
            "dl-a-wm": "watermark_video",
        };

        function withSuffix(filename, index) {
            const dotIndex = filename.lastIndexOf(".");
            if (dotIndex > 0) {
                return `${filename.slice(0, dotIndex)}(${index})${filename.slice(dotIndex)}`;
            }
            return `${filename}(${index})`;
        }

        const usedZipPaths = new Set();
        for (const link of links) {
            const baseParts = [];
            if (hasMultipleCollections) {
                baseParts.push(link.collectionFolder || "未知合集");
            }
            baseParts.push(typeFolderMap[link.type] || "other");

            let suffixIdx = 0;
            let fileName = link.filename;
            let zipPath = `${baseParts.join("/")}/${fileName}`;
            while (usedZipPaths.has(zipPath)) {
                suffixIdx += 1;
                fileName = withSuffix(link.filename, suffixIdx);
                zipPath = `${baseParts.join("/")}/${fileName}`;
            }
            usedZipPaths.add(zipPath);
            link.zipPath = zipPath;
        }

        if (isAppMode()) {
            try {
                let savedCount = 0;
                let failedCount = 0;
                let duplicateCount = 0;
                let rootDir = "";

                for (let i = 0; i < links.length; i++) {
                    const link = links[i];
                    const pct = Math.round(((i + 1) / links.length) * 95);
                    setZipProgress(`正在保存 ${i + 1}/${links.length}：${link.filename}`, false, pct);

                    try {
                        const resp = await fetch(`${API_BASE}/api/save_file`, {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ item: link }),
                        });
                        const j = await resp.json();

                        if (j && j.code === 0) {
                            savedCount += 1;
                            if (j.duplicate) duplicateCount += 1;
                            if (j.root_dir) rootDir = j.root_dir;
                        } else {
                            failedCount += 1;
                        }
                    } catch (_) {
                        failedCount += 1;
                    }
                }

                if (savedCount > 0) {
                    const summary = failedCount > 0
                        ? `已保存 ${savedCount}/${links.length}（去重 ${duplicateCount}，失败 ${failedCount}），目录：${rootDir || "downloads"}`
                        : `✅ 已保存 ${savedCount}/${links.length}（去重 ${duplicateCount}），目录：${rootDir || "downloads"}`;
                    setZipProgress(summary, failedCount > 0, 100);
                    return;
                }
                setZipProgress("应用目录保存不可用，改为浏览器打包 ZIP...", false, 5);
            } catch (_) {
                setZipProgress("应用目录保存不可用，改为浏览器打包 ZIP...", false, 5);
            }
        }

        const zip = new JSZip();
        let done = 0;
        let failed = 0;
        const CONCURRENT = 5;
        let nextIndex = 0;

        async function worker() {
            while (true) {
                const current = nextIndex++;
                if (current >= links.length) return;
                const link = links[current];

                try {
                    // 仅图片走服务器代理防盗链；视频由客户端浏览器直连 B 站 CDN
                    let fetchUrl = link.url;
                    if (link.type === "dl-a-img") {
                        fetchUrl = `${API_BASE}/api/proxy_img?url=${encodeURIComponent(link.url)}`;
                    }

                    const resp = await fetch(fetchUrl);
                    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
                    const blob = await resp.blob();
                    zip.file(link.zipPath || link.filename, blob);
                    done++;
                } catch (err) {
                    failed++;
                    console.error("下载失败:", link.filename, err);
                }

                const finished = done + failed;
                const dlPct = Math.round((finished / links.length) * 82);
                setZipProgress(
                    `正在拉取 ${finished}/${links.length}：${link.filename}` + (failed ? `（失败 ${failed}）` : ""),
                    false,
                    dlPct,
                );
            }
        }

        await Promise.all(Array.from({ length: CONCURRENT }, () => worker()));

        if (done === 0) {
            setZipProgress(`❌ 下载失败：全部 ${failed} 个资源均未拉取成功`, true);
            return;
        }

        setZipProgress("正在打包 ZIP...", false, 86);

        const zipBlob = await zip.generateAsync(
            {
                type: "blob",
                compression: "STORE",
            },
            (metadata) => {
                const packPct = 85 + Math.round(metadata.percent * 0.15);
                setZipProgress(`正在生成压缩包：${metadata.percent.toFixed(0)}%`, false, packPct);
            },
        );

        const typeNames = [];
        if (opts.img) typeNames.push("图片");
        if (opts.vid) typeNames.push("视频");
        if (opts.wm) typeNames.push("水印视频");
        const typeSuffix = typeNames.length === 3 ? "全部" : typeNames.join("+");

        const safeZipName = String(baseZipName || "B站收藏集").replace(/[<>:"/\\|?*]/g, "_").trim();
        const finalZipName = `${safeZipName}_${typeSuffix}.zip`;
        saveAs(zipBlob, finalZipName);

        if (failed > 0) {
            setZipProgress(`⚠️ ZIP 已导出（成功 ${done}，失败 ${failed}）`, true, 100);
        } else {
            setZipProgress(`✅ 下载完成：${finalZipName}（共 ${done} 个）`, false, 100);
        }
    } catch (e) {
        console.error("下载出错", e);
        setZipProgress("下载出错: " + (e.message || e), true);
    }
}

/* ============================================================
   Clear all
   ============================================================ */
function clearAll() {
    document.getElementById("act-id-input").value = "";
    document.getElementById("qr-thumbs").innerHTML = "";
    document.getElementById("qr-input").value = "";
    document.getElementById("results-body").innerHTML = "";
    document.getElementById("alerts").innerHTML = "";
    document.getElementById("results-wrap").classList.remove("on");
    document.getElementById("btn-dl-all").style.display = "none";
    document.getElementById("pagination").style.display = "none";
    hideProgress();
    state.allLinks = [];
    state.totalActIds = 0;
    state.successActIds = 0;
    state.failActIds = 0;
    window._allCollections = [];
    window._queriedActIds = new Set();
    window._succeededActIds = new Set();
    window._pages = [{ collections: [], cardCount: 0 }];
    window._currentPageIdx = 0;
    window._pendingActIds = [];
    window._pendingOpts = null;
    window._isPageFetching = false;
    window._batchSkippedCount = 0;
    searchState.page = 1;
    setZipProgress('');
    updateActionButtons();
}
/* ============================================================
   Emoji sheet splitting
   ============================================================ */
function splitEmojiSheet(imgUrl) {
    return new Promise(function (resolve, reject) {
        var img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = function () {
            var cvs = document.createElement("canvas");
            cvs.width = img.width;
            cvs.height = img.height;
            var ctx = cvs.getContext("2d");
            ctx.drawImage(img, 0, 0);
            var imageData = ctx.getImageData(0, 0, cvs.width, cvs.height);
            var data = imageData.data;

            // 逐行扫描，找到有非透明像素的行区间
            var rows = [];
            for (var y = 0; y < cvs.height; y++) {
                var hasPixel = false;
                for (var x = 0; x < cvs.width; x++) {
                    if (data[(y * cvs.width + x) * 4 + 3] > 30) { // alpha > 30
                        hasPixel = true;
                        break;
                    }
                }
                rows.push(hasPixel);
            }

            // 合并行区间
            var rowRanges = [];
            var inRow = false;
            var rowStart = 0;
            for (var y = 0; y < rows.length; y++) {
                if (rows[y] && !inRow) { rowStart = y; inRow = true; }
                if (!rows[y] && inRow) {
                    rowRanges.push({ start: rowStart, end: y - 1 });
                    inRow = false;
                }
            }
            if (inRow) rowRanges.push({ start: rowStart, end: rows.length - 1 });

            var results = [];

            for (var ri = 0; ri < rowRanges.length; ri++) {
                var rr = rowRanges[ri];
                // 在该行区间内逐列扫描
                var colHasPixel = [];
                for (var x = 0; x < cvs.width; x++) {
                    var hasP = false;
                    for (var y = rr.start; y <= rr.end; y++) {
                        if (data[(y * cvs.width + x) * 4 + 3] > 30) {
                            hasP = true;
                            break;
                        }
                    }
                    colHasPixel.push(hasP);
                }

                // 合并列区间
                var inCol = false;
                var colStart = 0;
                for (var x = 0; x < colHasPixel.length; x++) {
                    if (colHasPixel[x] && !inCol) { colStart = x; inCol = true; }
                    if (!colHasPixel[x] && inCol) {
                        // 裁剪该区域
                        var emojiCvs = document.createElement("canvas");
                        var ew = x - colStart + 1;
                        var eh = rr.end - rr.start + 1;
                        // 加 2px 内边距避免边缘裁切
                        var pad = 1;
                        var cropX = Math.max(0, colStart - pad);
                        var cropY = Math.max(0, rr.start - pad);
                        var cropW = Math.min(cvs.width - cropX, ew + pad * 2);
                        var cropH = Math.min(cvs.height - cropY, eh + pad * 2);
                        emojiCvs.width = cropW;
                        emojiCvs.height = cropH;
                        emojiCvs.getContext("2d").drawImage(
                            cvs, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH
                        );
                        results.push({ canvas: emojiCvs, x: colStart, y: rr.start });
                        inCol = false;
                    }
                }
                if (inCol) {
                    var emojiCvs = document.createElement("canvas");
                    var ew = colHasPixel.length - colStart;
                    var eh = rr.end - rr.start + 1;
                    var pad = 1;
                    var cropX = Math.max(0, colStart - pad);
                    var cropY = Math.max(0, rr.start - pad);
                    var cropW = Math.min(cvs.width - cropX, ew + pad * 2);
                    var cropH = Math.min(cvs.height - cropY, eh + pad * 2);
                    emojiCvs.width = cropW;
                    emojiCvs.height = cropH;
                    emojiCvs.getContext("2d").drawImage(
                        cvs, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH
                    );
                    results.push({ canvas: emojiCvs, x: colStart, y: rr.start });
                }
            }

            resolve(results);
        };
        img.onerror = function () { reject(new Error("图片加载失败")); };
        img.src = imgUrl;
    });
}

/* ============================================================
   Emoji card loader (collapsed preview + popup on click)
   ============================================================ */

async function loadEmojiCard(card, bodyEl, coll, collBlock, emojiWrap) {
    try {
        var imgLink = null;
        for (var dli = 0; dli < card.links.length; dli++) {
            if (card.links[dli].cls === "dl-a-img") {
                imgLink = card.links[dli].url;
                break;
            }
        }
        if (!imgLink) throw new Error("无图片链接");

        var proxyUrl = API_BASE + "/api/proxy_img?url=" + encodeURIComponent(imgLink);
        var rawEmojis = await splitEmojiSheet(proxyUrl);
        if (!rawEmojis || rawEmojis.length === 0) throw new Error("无透明区域");

        // 筛选：去掉内部透明占比 > 70% 或只有白色+透明的表情
        var emojis = [];
        rawEmojis.forEach(function (e) {
            var cvs = e.canvas;
            var ctx = cvs.getContext("2d");
            var imgData = ctx.getImageData(0, 0, cvs.width, cvs.height);
            var px = imgData.data;
            var total = cvs.width * cvs.height;
            var transparent = 0;
            var colored = 0; // 非白非透明的有色像素
            for (var pi = 0; pi < px.length; pi += 4) {
                var r = px[pi], g = px[pi + 1], b = px[pi + 2], a = px[pi + 3];
                if (a < 30) {
                    transparent++;
                } else if (r > 240 && g > 240 && b > 240) {
                    // 白色像素，不计入有色
                } else {
                    colored++;
                }
            }
            if (transparent / total < 0.7 && colored > 0) {
                emojis.push(e);
            }
        });
        if (emojis.length < 3) throw new Error("有效表情不足");

        // 成功！隐藏表情包卡片，改为在收藏集块上添加徽标
        emojiWrap.style.display = "none";

        // 在收藏集块体顶部添加表情徽标
        var emojiBadge = document.createElement("div");
        emojiBadge.className = "emoji-badge";

        var firstCvs = emojis[0].canvas;
        var badgeThumb = document.createElement("canvas");
        var bScale = Math.min(32 / firstCvs.width, 32 / firstCvs.height, 1);
        badgeThumb.width = Math.round(firstCvs.width * bScale);
        badgeThumb.height = Math.round(firstCvs.height * bScale);
        badgeThumb.getContext("2d").drawImage(firstCvs, 0, 0, badgeThumb.width, badgeThumb.height);
        badgeThumb.style.cssText = "border-radius:3px;border:1px solid #e3e5e7;flex-shrink:0;";

        var badgeInfo = document.createElement("span");
        badgeInfo.style.cssText = "font-size:12px;color:var(--sub);flex:1;";
        badgeInfo.textContent = "😊 " + emojis.length + " 个表情";

        var badgeBtn = document.createElement("button");
        badgeBtn.className = "btn btn-primary";
        badgeBtn.style.cssText = "font-size:11px;padding:3px 10px;flex-shrink:0;";
        badgeBtn.textContent = "查看";
        var emojiData = { card_name: card.card_name, emojis: emojis, coll_name: coll.name };
        badgeBtn.onclick = function (e) { e.stopPropagation(); openEmojiPopup(emojiData); };

        emojiBadge.appendChild(badgeThumb);
        emojiBadge.appendChild(badgeInfo);
        emojiBadge.appendChild(badgeBtn);
        collBlock.insertBefore(emojiBadge, collBlock.querySelector(".coll-body"));

    } catch (_) {
        // 失败 → 显示 emojiWrap 并回退
        emojiWrap.style.display = "";
        fallbackEmojiCard(card, bodyEl, coll);
    }
}

function openEmojiPopup(data) {
    if (!data) return;
    // 复用 fab-panel 样式，动态创建
    var existing = document.getElementById("emoji-popup");
    if (existing) existing.remove();

    var overlay = document.createElement("div");
    overlay.className = "fab-overlay show";
    overlay.id = "emoji-overlay";
    overlay.onclick = function () { closeEmojiPopup(); };

    var panel = document.createElement("div");
    panel.className = "fab-panel show";
    panel.id = "emoji-popup";
    panel.style.cssText = "left:50%;top:50%;transform:translate(-50%,-50%);width:440px;max-height:85vh;z-index:2001;display:flex;flex-direction:column;";

    var header = document.createElement("div");
    header.className = "fab-panel-header";
    header.innerHTML = '<span>😊 ' + data.card_name + '</span>' +
        '<div class="fab-panel-actions"><button class="fab-panel-btn" onclick="closeEmojiPopup()">✕</button></div>';

    var scrollBody = document.createElement("div");
    scrollBody.className = "emoji-popup-body";
    scrollBody.style.cssText = "flex:1;overflow-y:auto;";

    data.emojis.forEach(function (emo, idx) {
        (function (idx) {
            var wrapper = document.createElement("div");
            wrapper.className = "emoji-popup-item";
            wrapper.title = "点击下载";

            var cvs = emo.canvas;
            var thumb = document.createElement("canvas");
            var maxSize = 72;
            var scale = Math.min(maxSize / cvs.width, maxSize / cvs.height, 1);
            thumb.width = Math.round(cvs.width * scale);
            thumb.height = Math.round(cvs.height * scale);
            thumb.getContext("2d").drawImage(cvs, 0, 0, thumb.width, thumb.height);

            wrapper.onclick = function () {
                cvs.toBlob(function (blob) {
                    var a = document.createElement("a");
                    a.href = URL.createObjectURL(blob);
                    a.download = (data.card_name + "_" + (idx + 1)) + ".png";
                    a.click();
                    URL.revokeObjectURL(a.href);
                });
            };

            wrapper.appendChild(thumb);

            var label = document.createElement("span");
            label.textContent = (idx + 1);
            wrapper.appendChild(label);

            scrollBody.appendChild(wrapper);
        })(idx);
    });

    panel.appendChild(header);
    panel.appendChild(scrollBody);

    // 下载全部 (ZIP) — 独立底部栏
    if (data.emojis.length > 1) {
        var footer = document.createElement("div");
        footer.className = "emoji-popup-footer";
        var dlZipBtn = document.createElement("button");
        dlZipBtn.className = "btn btn-green";
        dlZipBtn.style.cssText = "width:100%;padding:10px;font-size:13px;justify-content:center;";
        dlZipBtn.textContent = "⬇️ 下载全部 " + data.emojis.length + " 个 (ZIP)";
        dlZipBtn.onclick = function () { downloadEmojiZip(data); };
        footer.appendChild(dlZipBtn);
        panel.appendChild(footer);
    }

    document.body.appendChild(overlay);
    document.body.appendChild(panel);
}

function closeEmojiPopup() {
    var p = document.getElementById("emoji-popup");
    var o = document.getElementById("emoji-overlay");
    if (p) p.remove();
    if (o) o.remove();
}

function downloadEmojiZip(data) {
    if (typeof JSZip === "undefined") {
        showNotice("JSZip 未加载，暂不支持 ZIP 下载", "err");
        return;
    }
    var zip = new JSZip();
    var folder = zip.folder(data.card_name.replace(/[<>:"/\\|?*]/g, "_") + "_表情") || zip;
    var done = 0;

    data.emojis.forEach(function (emo, idx) {
        var blob = dataURLToBlob(emo.canvas.toDataURL("image/png"));
        var name = (idx + 1) + ".png";
        folder.file(name, blob);
    });

    zip.generateAsync({ type: "blob" }).then(function (content) {
        var a = document.createElement("a");
        a.href = URL.createObjectURL(content);
        a.download = (data.card_name || "表情包").replace(/[<>:"/\\|?*]/g, "_") + ".zip";
        a.click();
        URL.revokeObjectURL(a.href);
        showNotice("✅ 表情包 ZIP 下载完成", "ok");
    });
}

function dataURLToBlob(dataURL) {
    var parts = dataURL.split(",");
    var mime = parts[0].match(/:(.*?);/)[1];
    var bytes = atob(parts[1]);
    var buf = new ArrayBuffer(bytes.length);
    var view = new Uint8Array(buf);
    for (var i = 0; i < bytes.length; i++) view[i] = bytes.charCodeAt(i);
    return new Blob([buf], { type: mime });
}

function fallbackEmojiCard(card, bodyEl, coll) {
    bodyEl.innerHTML = "";
    bodyEl.className = "emoji-card-body";
    bodyEl.style.cssText = "";

    for (var fi = 0; fi < card.links.length; fi++) {
        var dl = card.links[fi];
        var url = dl.url;
        var el;
        if (dl.cls === "dl-a-img") {
            el = document.createElement("img");
            el.src = API_BASE + "/api/proxy_img?url=" + encodeURIComponent(url);
            el.alt = card.card_name + " 图片";
            el.style.cssText = "max-width:100%;border-radius:6px;display:block;";
        } else if (dl.cls === "dl-a-vid") {
            el = document.createElement("video");
            el.src = url; el.controls = true; el.preload = "none";
            el.style.cssText = "max-width:100%;border-radius:6px;";
        } else if (dl.cls === "dl-a-wm") {
            el = document.createElement("video");
            el.src = url; el.controls = true; el.preload = "none";
            el.style.cssText = "max-width:100%;border-radius:6px;";
        } else continue;

        bodyEl.appendChild(el);

        var filename = (card.card_name || "emoji").replace(/[<>:"/\\|?*\s]/g, "_");
        if (dl.cls === "dl-a-wm") filename += "-水印";
        filename += "." + (dl.ext || "png");
        state.allLinks.push({
            url: url, filename: filename, type: dl.cls,
            collectionFolder: (coll.name || "未知合集").replace(/[<>:"/\\|?*\s]/g, "_"),
        });
    }
}

/* ============================================================
   Input tab switching
   ============================================================ */
function switchInputTab(tab) {
    document.querySelectorAll(".card-tab").forEach(function (t) {
        t.classList.toggle("active", t.dataset.tab === tab);
    });
    document.querySelectorAll(".card-tab-content").forEach(function (c) {
        c.classList.toggle("active", c.id === "tab-" + tab);
    });
}

var _zipProgressTimer = null;

function setZipProgress(text, isError, percent) {
    var statusEl = document.getElementById("dl-panel-status");
    if (statusEl) {
        statusEl.textContent = text || "";
        statusEl.style.color = isError ? "#ff4d4f" : "var(--sub)";
    }
    var notice = document.getElementById("top-notice");
    var noticeText = document.getElementById("top-notice-text");
    var barWrap = document.getElementById("top-notice-bar-wrap");
    var bar = document.getElementById("top-notice-bar");

    if (_zipProgressTimer) { clearTimeout(_zipProgressTimer); _zipProgressTimer = null; }
    if (text) {
        noticeText.textContent = text;
        notice.classList.toggle("err", !!isError);
        if (barWrap && bar) {
            if (typeof percent === "number" && !isError && percent < 100) {
                barWrap.style.display = "block";
                bar.style.width = Math.max(2, Math.min(100, percent)) + "%";
            } else {
                barWrap.style.display = "none";
                bar.style.width = "0%";
            }
        }
        notice.classList.add("show");
        if (isError || typeof percent !== "number" || percent >= 100) {
            _zipProgressTimer = setTimeout(function () {
                notice.classList.remove("show");
                _zipProgressTimer = null;
            }, isError ? 4200 : 3000);
        }
    } else {
        notice.classList.remove("show");
    }
}

/* ============================================================
   Share link
   ============================================================ */
function doShare() {
    var succeeded = window._succeededActIds;
    if (!succeeded || !succeeded.size) {
        showToast("❌ 没有查询成功的 act_id 可供分享", true);
        return;
    }

    var actIds = Array.from(succeeded);
    var url = location.origin + location.pathname + "?act_id=" + actIds.join(",");

    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(function () {
            showToast("✅ 分享链接已复制到剪切板", false);
        }).catch(function () {
            showToast("❌ 复制失败", true);
        });
    } else {
        // Fallback for older browsers
        try {
            var ta = document.createElement("textarea");
            ta.value = url;
            ta.style.position = "fixed";
            ta.style.opacity = "0";
            document.body.appendChild(ta);
            ta.select();
            document.execCommand("copy");
            document.body.removeChild(ta);
            showToast("✅ 分享链接已复制到剪切板", false);
        } catch (e) {
            showToast("❌ 复制失败", true);
        }
    }
}
// 自动读取 URL 参数（兼容动态加载脚本场景）
function autoStartFromUrl() {
    var params = new URLSearchParams(window.location.search);
    var raw = params.get("id") || params.get("act_id");
    if (!raw || !raw.trim()) return;

    var actIds = parseActIds(raw);
    if (!actIds.length) {
        // Maybe a URL — defer to extractActId (async)
        extractActId(raw.trim()).then(function (single) {
            if (single) {
                var ids = parseActIds(single);
                if (ids.length) {
                    document.getElementById("act-id-input").value = ids.join(", ");
                    startFetch();
                }
            }
        });
    } else {
        document.getElementById("act-id-input").value = actIds.join(", ");
        startFetch();
    }
}

// DOMContentLoaded may have already fired (app.js is dynamically loaded)
function onReady(fn) {
    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", fn);
    } else {
        fn();
    }
}
/* ============================================================
   深色主题切换、长按防误触清空、高清灯箱、快捷键与剪贴板贴码
   ============================================================ */
function updateThemeButtonIcon() {
    var btn = document.getElementById("theme-toggle");
    if (!btn) return;
    var cur = document.documentElement.getAttribute("data-theme") || "light";
    btn.textContent = cur === "dark" ? "☀️" : "🌙";
    btn.title = cur === "dark" ? "切换为浅色主题" : "切换为深色主题";
}

function toggleTheme() {
    var cur = document.documentElement.getAttribute("data-theme") || "light";
    var next = cur === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    try { localStorage.setItem("bili_theme", next); } catch (_) { }
    updateThemeButtonIcon();
}

function bindPressAndHoldClear(btnId, onConfirm, emptyCheckFn) {
    var btn = document.getElementById(btnId);
    if (!btn) return;
    var rafId = null;
    var startTs = 0;
    var HOLD_MS = 750;
    var triggered = false;

    function resetHold(wasShortTap) {
        if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
        btn.style.setProperty("--hold-pct", "0%");
        if (wasShortTap && !triggered && startTs > 0) {
            if (emptyCheckFn && emptyCheckFn()) {
                showNotice("当前列表已经是空的", "warn");
            } else {
                showNotice("请长按 0.8 秒确认清空（防止误触）", "warn");
            }
        }
        startTs = 0;
        triggered = false;
    }

    function step(now) {
        var elapsed = now - startTs;
        var pct = Math.min(100, (elapsed / HOLD_MS) * 100);
        btn.style.setProperty("--hold-pct", pct.toFixed(1) + "%");
        if (pct >= 100) {
            triggered = true;
            btn.style.setProperty("--hold-pct", "0%");
            startTs = 0;
            rafId = null;
            onConfirm();
            return;
        }
        rafId = requestAnimationFrame(step);
    }

    function startHold(e) {
        if (e.type === "mousedown" && e.button !== 0) return;
        if (emptyCheckFn && emptyCheckFn()) {
            showNotice("当前列表已经是空的", "warn");
            return;
        }
        triggered = false;
        startTs = performance.now();
        if (rafId) cancelAnimationFrame(rafId);
        rafId = requestAnimationFrame(step);
    }

    btn.addEventListener("mousedown", startHold);
    btn.addEventListener("touchstart", startHold, { passive: true });
    btn.addEventListener("mouseup", function () { resetHold(true); });
    btn.addEventListener("mouseleave", function () { resetHold(false); });
    btn.addEventListener("touchend", function () { resetHold(true); });
    btn.addEventListener("touchcancel", function () { resetHold(false); });
}

var _lbState = {
    open: false,
    coll: null,
    cards: [],
    index: 0,
    preferredType: "img",
};

function openLightbox(coll, cards, index, preferredType) {
    if (!cards || !cards.length) return;
    _lbState.open = true;
    _lbState.coll = coll;
    _lbState.cards = cards;
    _lbState.index = Math.max(0, Math.min(cards.length - 1, index || 0));
    _lbState.preferredType = preferredType || "img";

    var overlay = document.getElementById("lightbox-overlay");
    if (overlay) {
        overlay.classList.add("show");
        overlay.setAttribute("aria-hidden", "false");
    }
    renderLightboxFrame();
}

function closeLightbox() {
    _lbState.open = false;
    var overlay = document.getElementById("lightbox-overlay");
    var stage = document.getElementById("lightbox-stage");
    if (overlay) {
        overlay.classList.remove("show");
        overlay.setAttribute("aria-hidden", "true");
    }
    if (stage) stage.innerHTML = "";
}

function stepLightbox(delta) {
    if (!_lbState.open || !_lbState.cards.length) return;
    var total = _lbState.cards.length;
    _lbState.index = (_lbState.index + delta + total) % total;
    renderLightboxFrame();
}

function renderLightboxFrame() {
    var card = _lbState.cards[_lbState.index];
    var coll = _lbState.coll;
    if (!card) return;

    var titleEl = document.getElementById("lightbox-title");
    var subEl = document.getElementById("lightbox-sub");
    var stage = document.getElementById("lightbox-stage");
    var favBtn = document.getElementById("lightbox-fav");
    var dlBtn = document.getElementById("lightbox-dl");
    var prevBtn = document.getElementById("lightbox-prev");
    var nextBtn = document.getElementById("lightbox-next");

    if (titleEl) titleEl.textContent = card.card_name || "";
    if (subEl) {
        subEl.textContent = (coll && coll.name ? coll.name + " · " : "") +
            (_lbState.index + 1) + " / " + _lbState.cards.length;
    }
    if (prevBtn) prevBtn.style.display = _lbState.cards.length > 1 ? "flex" : "none";
    if (nextBtn) nextBtn.style.display = _lbState.cards.length > 1 ? "flex" : "none";

    var imgLink = card.links.find(function (l) { return l.cls === "dl-a-img"; });
    var chosen = imgLink || card.links[0];
    var chosenType = chosen && chosen.cls === "dl-a-vid" ? "vid" : (chosen && chosen.cls === "dl-a-wm" ? "wm" : "img");

    if (stage) {
        stage.innerHTML = "";
        if (chosen && chosen.cls === "dl-a-img") {
            var img = document.createElement("img");
            img.src = API_BASE + "/api/proxy_img?url=" + encodeURIComponent(chosen.url);
            img.alt = card.card_name || "";
            stage.appendChild(img);
        } else if (chosen) {
            var vid = document.createElement("video");
            vid.src = chosen.url;
            vid.controls = true;
            vid.autoplay = true;
            stage.appendChild(vid);
        }
    }

    if (favBtn && coll) {
        var active = isCardFavorite(coll.actId, card.card_name);
        favBtn.classList.toggle("active", active);
        favBtn.textContent = active ? "★ 已收藏" : "★ 收藏";
        favBtn.onclick = function () {
            toggleCardFavorite(coll, card);
            syncFavoriteButtonsOnPage();
            renderLightboxFrame();
        };
    }

    if (dlBtn && coll) {
        dlBtn.onclick = function () {
            downloadSingleResource(card, chosenType, coll);
        };
    }
}

async function detectScanAvailability() {
    var scanFab = document.getElementById("scan-fab");
    if (!scanFab || isAppMode()) return;
    try {
        var res = await fetch(API_BASE + "/api/check_login");
        var j = await res.json();
        if (j && j.code === 0 && j.data && !j.data.logged_in) {
            scanFab.style.display = "none";
        }
    } catch (_) { }
}

onReady(function () {
    updateThemeButtonIcon();
    autoStartFromUrl();
    renderHistory();
    detectScanAvailability();

    var actInput = document.getElementById("act-id-input");
    if (actInput) {
        actInput.addEventListener("keydown", function (e) {
            if (e.key === "Enter") {
                e.preventDefault();
                startFetch();
            }
        });
    }

    bindPressAndHoldClear(
        "btn-clear-fav",
        function () { clearFavorites(); },
        function () {
            var d = getFavorites();
            return !d.collections.length && !d.cards.length;
        },
    );
    bindPressAndHoldClear(
        "btn-clear-hist",
        function () {
            clearHistory();
            showNotice("已清空全部查询历史", "ok");
        },
        function () { return !getHistory().length; },
    );

    var lbOverlay = document.getElementById("lightbox-overlay");
    var lbStage = document.getElementById("lightbox-stage");
    var lbClose = document.getElementById("lightbox-close");
    var lbPrev = document.getElementById("lightbox-prev");
    var lbNext = document.getElementById("lightbox-next");
    if (lbClose) lbClose.onclick = closeLightbox;
    if (lbPrev) lbPrev.onclick = function (e) { e.stopPropagation(); stepLightbox(-1); };
    if (lbNext) lbNext.onclick = function (e) { e.stopPropagation(); stepLightbox(1); };
    if (lbStage) {
        lbStage.onclick = function (e) {
            if (e.target === lbStage) closeLightbox();
        };
    }
    if (lbOverlay) {
        lbOverlay.onclick = function (e) {
            if (e.target === lbOverlay) closeLightbox();
        };
    }

    document.addEventListener("keydown", function (e) {
        if (_lbState.open) {
            if (e.key === "Escape") { e.preventDefault(); closeLightbox(); }
            else if (e.key === "ArrowLeft") { e.preventDefault(); stepLightbox(-1); }
            else if (e.key === "ArrowRight") { e.preventDefault(); stepLightbox(1); }
            return;
        }
        if (e.key === "Escape") {
            closeFloatingPanels();
            closeEmojiPopup();
            toggleSearchDropdown(false);
        }
    });

    document.addEventListener("paste", function (e) {
        var cd = e.clipboardData;
        if (!cd || !cd.items) return;
        var imgFiles = [];
        for (var i = 0; i < cd.items.length; i++) {
            var it = cd.items[i];
            if (it.kind === "file" && it.type && it.type.indexOf("image/") === 0) {
                var f = it.getAsFile();
                if (f) imgFiles.push(f);
            }
        }
        if (imgFiles.length > 0) {
            e.preventDefault();
            switchInputTab("qr");
            showNotice("📷 已捕获剪贴板图片，正在识别二维码…", "ok");
            processQrFiles(imgFiles);
        }
    });
});

/* ============================================================
   Batch Scan: check a range of act_ids for existence
   — 顺序扫描 + 随机延迟，避免触发 B 站 412 风控
   ============================================================ */
let batchScanAbort = false;

/** 随机延迟 ms */
function randomDelay(min, max) {
    return new Promise(function (resolve) {
        setTimeout(resolve, min + Math.random() * (max - min));
    });
}

async function startBatchScan() {
    var hintEl = document.getElementById("scan-hint");

    // ── 检查登录状态 ──
    try {
        var loginRes = await fetch(API_BASE + "/api/check_login");
        var loginJson = await loginRes.json();
        if (loginJson.code === 0 && !loginJson.data.logged_in) {
            hintEl.textContent = "⚠️ 批量扫描需要登录才能使用，请先配置 B 站 Cookie（SESSDATA）。";
            hintEl.style.color = "#ff4d4f";
            return;
        }
    } catch (_) {
        hintEl.textContent = "⚠️ 无法检查登录状态，请稍后重试。";
        hintEl.style.color = "#ff4d4f";
        return;
    }
    hintEl.style.color = "";

    var startEl = document.getElementById("scan-start");
    var endEl = document.getElementById("scan-end");
    var btn = document.getElementById("btn-scan");
    var resultsEl = document.getElementById("scan-results");
    var progressEl = document.getElementById("scan-progress");
    var progBar = document.getElementById("scan-prog-bar");
    var progText = document.getElementById("scan-prog-text");

    var start = parseInt(startEl.value, 10);
    var end = parseInt(endEl.value, 10);

    if (isNaN(start) || isNaN(end) || start < 1 || end < 1 || end < start) {
        hintEl.textContent = "⚠️ 请输入有效的 act_id 范围（起始 ≤ 结束，且均为正整数）。";
        hintEl.style.color = "#ff4d4f";
        return;
    }
    hintEl.style.color = "";
    hintEl.textContent = "正在扫描 " + start + " ~ " + end + "，共 " + (end - start + 1) + " 个 act_id…";

    batchScanAbort = false;
    btn.disabled = true;
    btn.textContent = "⏳ 扫描中…";
    btn.style.display = "none";
    document.getElementById("btn-scan-stop").style.display = "inline-flex";
    progressEl.style.display = "block";
    resultsEl.innerHTML = "";

    var ids = [];
    for (var i = start; i <= end; i++) {
        ids.push(i);
    }
    var total = ids.length;
    var found = [];
    var notFound = [];
    var errors = [];

    // ── 顺序扫描，每两个请求之间随机延迟 0.5~1.5 秒 ──
    for (var idx = 0; idx < total; idx++) {
        if (batchScanAbort) break;

        var actId = ids[idx];

        // 请求之间加随机延迟（第一个不等）
        if (idx > 0) {
            await randomDelay(500, 1500);
        }

        // 带指数退避的重试（最多 3 次）
        var success = false;
        for (var retry = 0; retry < 3 && !success; retry++) {
            if (batchScanAbort) break;
            if (retry > 0) {
                await randomDelay(2000 * retry, 2000 * retry + 1000);
            }
            try {
                var res = await fetch(
                    API_BASE + "/api/check_act_id?act_id=" + encodeURIComponent(actId)
                );
                var json = await res.json();
                if (json.code === 0 && json.data) {
                    if (json.data.exists) {
                        found.push({ act_id: actId, name: json.data.name });
                        saveAvailableActId(actId, json.data.name);
                    } else {
                        notFound.push(actId);
                    }
                    success = true;
                } else if (res.status >= 500) {
                    // 服务端错误，可以重试
                    continue;
                } else {
                    errors.push(actId);
                    success = true; // 标记为已处理
                }
            } catch (err) {
                if (err.name === "AbortError") { batchScanAbort = true; break; }
                // 网络错误可能是 412，重试
                continue;
            }
        }
        if (!success) {
            errors.push(actId);
        }

        // 更新进度
        var pct = Math.round(((idx + 1) / total) * 100);
        progBar.style.width = pct + "%";
        progText.textContent = "已检查 " + (idx + 1) + "/" + total +
            "，存在 " + found.length + " 个，不存在 " + notFound.length + " 个" +
            (errors.length ? "，错误 " + errors.length + " 个" : "");

        // 每 10 个或最后更新一次界面
        if ((idx + 1) % 10 === 0 || idx + 1 === total) {
            renderScanResults(resultsEl, found, notFound, errors, total);
        }
    }

    // Final render
    renderScanResults(resultsEl, found, notFound, errors, total);

    btn.disabled = false;
    btn.textContent = "🚀 开始扫描";
    btn.style.display = "";
    document.getElementById("btn-scan-stop").style.display = "none";
    hintEl.textContent = "扫描完成！共 " + total + " 个 act_id，存在 " + found.length + " 个。点击绿色标签可填入输入框并查询。";

    // If some act_ids exist, offer to query them
    if (found.length > 0) {
        var actIdList = found.map(function (f) { return f.act_id; }).join(", ");
        var fillBtn = document.createElement("div");
        fillBtn.style.cssText = "margin-top:8px;display:flex;gap:8px;flex-wrap:wrap;align-items:center;";
        fillBtn.innerHTML =
            '<button class="btn btn-primary" onclick="fillFoundActIds()" style="font-size:12px;padding:5px 14px;">📋 查询找到的 ' + found.length + ' 个 act_id</button>' +
            '<span style="font-size:11px;color:var(--sub);">将已找到的 act_id 填入输入框并获取下载链接</span>';
        resultsEl.appendChild(fillBtn);
        // Store found ids for fillFoundActIds
        window._batchFoundIds = found.map(function (f) { return f.act_id; });
    }
}

async function saveAvailableActId(actId, name) {
    try {
        await fetch(API_BASE + "/api/available_act_ids", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ act_id: String(actId), name: name || "" }),
        });
    } catch (_) { }
}

async function loadAvailableActIds() {
    var resultsEl = document.getElementById("scan-results");
    var hintEl = document.getElementById("scan-hint");
    try {
        var res = await fetch(API_BASE + "/api/available_act_ids");
        var json = await res.json();
        if (!res.ok || json.code !== 0) throw new Error(json.message || ("HTTP " + res.status));
        var items = json.data || [];
        window._batchFoundIds = items.map(function (item) { return String(item.act_id); });
        renderScanResults(resultsEl, items, [], [], items.length);
        hintEl.textContent = items.length ? "已加载本地记录，可点击标签追加 act_id。" : "本地还没有可用 act_id 记录。";
    } catch (err) {
        hintEl.textContent = "加载记录失败：" + (err.message || String(err));
        hintEl.style.color = "#ff4d4f";
    }
}

async function startPreviewScan() {
    var startEl = document.getElementById("scan-preview-start");
    var countEl = document.getElementById("scan-preview-count");
    var btn = document.getElementById("btn-preview-scan");
    var resultsEl = document.getElementById("scan-results");
    var hintEl = document.getElementById("scan-hint");
    var progressEl = document.getElementById("scan-progress");
    var progBar = document.getElementById("scan-prog-bar");
    var progText = document.getElementById("scan-prog-text");

    var start = parseInt(startEl.value, 10);
    var count = parseInt(countEl.value, 10);
    if (isNaN(start) || isNaN(count) || start < 1 || count < 1) {
        hintEl.textContent = "请输入有效的起始 act_id 和扫描数量。";
        hintEl.style.color = "#ff4d4f";
        return;
    }

    hintEl.style.color = "";
    hintEl.textContent = "正在连续预览扫描...";
    btn.disabled = true;
    progressEl.style.display = "block";
    resultsEl.innerHTML = "";
    var found = [];
    var notFound = [];
    var errors = [];

    for (var i = 0; i < count; i++) {
        if (batchScanAbort) break;
        var actId = start + i;
        if (i > 0) await randomDelay(500, 1500);
        try {
            var res = await fetch(API_BASE + "/api/check_act_id?act_id=" + encodeURIComponent(actId));
            var json = await res.json();
            if (json.code === 0 && json.data && json.data.exists) {
                var item = { act_id: actId, name: json.data.name };
                found.push(item);
                saveAvailableActId(actId, json.data.name);
                appendPreviewScanItem(resultsEl, item);
            } else {
                notFound.push(actId);
            }
        } catch (_) {
            errors.push(actId);
        }
        var pct = Math.round(((i + 1) / count) * 100);
        progBar.style.width = pct + "%";
        progText.textContent = "已扫描 " + (i + 1) + "/" + count + "，可用 " + found.length + " 个";
    }

    btn.disabled = false;
    hintEl.textContent = "预览扫描完成，可用 " + found.length + " 个，已写入本地记录文件。";
    window._batchFoundIds = found.map(function (item) { return item.act_id; });
    if (!found.length) renderScanResults(resultsEl, found, notFound, errors, count);
}

function appendPreviewScanItem(container, item) {
    var row = document.createElement("div");
    row.className = "scan-preview-item";
    row.innerHTML = '<span class="scan-preview-name">' + escHtml(item.name || String(item.act_id)) + '</span>' +
        '<span class="scan-preview-id">act_id: ' + escHtml(String(item.act_id)) + '</span>';
    row.onclick = function () {
        document.getElementById("act-id-input").value = String(item.act_id);
        startFetch();
    };
    container.appendChild(row);
}

function stopBatchScan() {
    batchScanAbort = true;
    var btn = document.getElementById("btn-scan");
    var stopBtn = document.getElementById("btn-scan-stop");
    var hintEl = document.getElementById("scan-hint");
    btn.disabled = false;
    btn.textContent = "🚀 开始扫描";
    btn.style.display = "";
    stopBtn.style.display = "none";
    hintEl.textContent = "⏹ 已手动停止扫描。";
}

function renderScanResults(container, found, notFound, errors, total) {
    container.innerHTML = "";

    // Stats
    var stats = document.createElement("div");
    stats.className = "scan-stats";
    stats.innerHTML =
        '<span class="scan-stat-item scan-stat-total">📊 总计 <span class="scan-stat-num">' + total + '</span></span>' +
        '<span class="scan-stat-item scan-stat-ok">✅ 存在 <span class="scan-stat-num">' + found.length + '</span></span>' +
        '<span class="scan-stat-item scan-stat-fail">❌ 不存在 <span class="scan-stat-num">' + notFound.length + '</span></span>' +
        (errors.length ? '<span class="scan-stat-item" style="color:#fa8c16;">⚠️ 错误 <span class="scan-stat-num" style="color:#fa8c16;">' + errors.length + '</span></span>' : "");
    container.appendChild(stats);

    // Only show badges if total is reasonable
    if (total > 500) {
        // Too many to show individually, show summary only
        return;
    }

    // Found badges (green)
    found.sort(function (a, b) { return a.act_id - b.act_id; });
    for (var i = 0; i < found.length; i++) {
        var f = found[i];
        var badge = document.createElement("span");
        badge.className = "scan-badge scan-badge-ok act-id-clickable";
        badge.title = f.name || ("act_id=" + f.act_id);
        badge.textContent = f.act_id;
        badge.onclick = (function (id, name) {
            return function () {
                var input = document.getElementById("act-id-input");
                var existing = input.value.trim();
                var ids = existing ? parseActIds(existing) : [];
                if (ids.indexOf(String(id)) === -1) {
                    ids.push(String(id));
                }
                input.value = ids.join(", ");
                input.focus();
                showToast("✅ 已添加 act_id=" + id + (name ? "（" + name + "）" : ""), false);
            };
        })(f.act_id, f.name);
        container.appendChild(badge);
    }

    // Separator if both found and not found
    if (found.length > 0 && notFound.length > 0) {
        var sep = document.createElement("span");
        sep.style.cssText = "font-size:10px;color:#ccc;padding:0 2px;";
        sep.textContent = "|";
        container.appendChild(sep);
    }

    // Not found badges (red) - only show first 50 if too many
    notFound.sort(function (a, b) { return a - b; });
    var showNotFound = notFound.slice(0, 50);
    for (var j = 0; j < showNotFound.length; j++) {
        var badge2 = document.createElement("span");
        badge2.className = "scan-badge scan-badge-fail";
        badge2.textContent = showNotFound[j];
        container.appendChild(badge2);
    }
    if (notFound.length > 50) {
        var more = document.createElement("span");
        more.className = "scan-badge scan-badge-skip";
        more.textContent = "…还有 " + (notFound.length - 50) + " 个";
        container.appendChild(more);
    }
}

function fillFoundActIds() {
    var ids = window._batchFoundIds;
    if (!ids || !ids.length) return;
    document.getElementById("act-id-input").value = ids.join(", ");
    showToast("✅ 已填入 " + ids.length + " 个 act_id", false);
    startFetch();
}

// ── 回到顶部 ──
window.addEventListener("scroll", function () {
    var el = document.getElementById("back-top");
    if (!el) return;
    if (window.scrollY > 400) {
        el.classList.add("show");
    } else {
        el.classList.remove("show");
    }
});
