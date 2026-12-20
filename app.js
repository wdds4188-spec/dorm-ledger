/* 宿舍记账 · 纯前端逻辑 */

/* ========== 1. 常量 ========== */
const STORAGE_KEY = "dorm-ledger:v1";
const MEMBER_KEY = "dorm-members:v1";
const MAX_MEMBERS = 8;

// 短选择器
const $ = (selector) => document.querySelector(selector);

// 新记录用时间戳作 id
function nextId() {
    return Date.now();
}

/* ========== 2. 存储读写 ========== */
function loadMembers() {
    const raw = localStorage.getItem(MEMBER_KEY);
    if (!raw) return null;
    try {
        const data = JSON.parse(raw);
        return Array.isArray(data) && data.length > 0 ? data : null;
    } catch {
        return null;
    }
}

function saveMembers() {
    localStorage.setItem(MEMBER_KEY, JSON.stringify(members));
}

function loadExpenses() {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    try {
        const data = JSON.parse(raw);
        return Array.isArray(data) ? data : null;
    } catch {
        return null;
    }
}

function saveExpenses() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(expenses));
}

/* ========== 3. 初始数据 ========== */
const members = loadMembers() ?? [
    { id: 1, name: "我" },
    { id: 2, name: "室友A" },
    { id: 3, name: "室友B" },
];

// 金额统一以「分」为整数存储
const expenses = loadExpenses() ?? [
    { id: 1, payerId: 1, amount: 3600, desc: "洗衣液", splitAmong: [1, 2, 3] },
    { id: 2, payerId: 2, amount: 4800, desc: "电费", splitAmong: [1, 2, 3] },
    { id: 3, payerId: 3, amount: 2400, desc: "垃圾袋", splitAmong: [1, 3] },
];

/* ========== 4. 算账 ========== */
// 统计每人实付与应出（分）
function computeBalances() {
    const paid = {};
    const owed = {};
    for (const m of members) {
        paid[m.id] = 0;
        owed[m.id] = 0;
    }

    for (const e of expenses) {
        paid[e.payerId] += e.amount;

        // 平摊除不尽的余数归付款人
        const n = e.splitAmong.length;
        const base = Math.floor(e.amount / n);
        owed[e.payerId] += e.amount - base * n;
        for (const id of e.splitAmong) owed[id] += base;
    }

    return { paid, owed };
}

// 净额 = 实付 − 应出，再用双指针贪心匹配债务人与债权人
function settle() {
    const { paid, owed } = computeBalances();
    const debtors = [];
    const creditors = [];

    for (const m of members) {
        const net = paid[m.id] - owed[m.id];
        if (net < 0) debtors.push({ name: m.name, amount: -net });
        else if (net > 0) creditors.push({ name: m.name, amount: net });
    }

    const transfers = [];
    let i = 0;
    let j = 0;

    while (i < debtors.length && j < creditors.length) {
        const amount = Math.min(debtors[i].amount, creditors[j].amount);
        transfers.push({ from: debtors[i].name, to: creditors[j].name, amount });
        debtors[i].amount -= amount;
        creditors[j].amount -= amount;
        if (debtors[i].amount === 0) i++;
        if (creditors[j].amount === 0) j++;
    }

    return transfers;
}

/* ========== 5. 渲染 ========== */
function nameOf(id) {
    const m = members.find((item) => item.id === id);
    return m ? m.name : "未知";
}

function renderMembers() {
    const box = $("#member-chips");
    box.innerHTML = "";
    for (const m of members) {
        const input = document.createElement("input");
        input.type = "text";
        input.value = m.name;
        input.maxLength = 8;
        input.dataset.id = m.id;
        box.appendChild(input);
    }
}

function renderPayerOptions() {
    const select = $("#payer");
    select.innerHTML = "";
    for (const m of members) {
        const opt = document.createElement("option");
        opt.value = m.id;
        opt.textContent = m.name;
        select.appendChild(opt);
    }
}

function renderSplitOptions() {
    const box = $("#split-options");
    box.innerHTML = "";
    for (const m of members) {
        const label = document.createElement("label");
        const cb = document.createElement("input");
        cb.type = "checkbox";
        cb.value = m.id;
        cb.checked = true;
        label.append(cb, m.name);
        box.appendChild(label);
    }
}

function renderList() {
    const list = $("#expense-list");
    list.innerHTML = "";
    for (const e of expenses) {
        const li = document.createElement("li");
        li.className = "expense-item";

        const desc = document.createElement("span");
        desc.className = "expense-desc";
        desc.textContent = e.desc;

        const meta = document.createElement("span");
        meta.className = "expense-meta";
        meta.textContent = `${nameOf(e.payerId)} 付 ¥${(e.amount / 100).toFixed(2)}`;

        const del = document.createElement("button");
        del.type = "button";
        del.className = "expense-del";
        del.textContent = "删除";
        del.dataset.id = e.id;

        li.append(desc, meta, del);
        list.appendChild(li);
    }
}

function renderSettlement() {
    const box = $("#settlement");
    box.innerHTML = "";

    if (expenses.length === 0) {
        box.textContent = "还没有账目，先记一笔。";
        return;
    }

    const transfers = settle();
    if (transfers.length === 0) {
        box.textContent = "都结清了，谁也不欠谁。";
        return;
    }

    const ul = document.createElement("ul");
    ul.className = "settle-list";
    for (const t of transfers) {
        const li = document.createElement("li");
        li.textContent = `${t.from} → ${t.to}  ¥${(t.amount / 100).toFixed(2)}`;
        ul.appendChild(li);
    }
    box.appendChild(ul);
}

function render() {
    renderList();
    renderSettlement();
}

/* ========== 6. 事件绑定 ========== */
// 成员改名：change 提交，空名回退
$("#member-chips").addEventListener("change", (event) => {
    const input = event.target.closest("input[data-id]");
    if (!input) return;

    const name = input.value.trim();
    if (name === "") {
        alert("名字不能为空");
        renderMembers();
        return;
    }

    const m = members.find((item) => item.id === Number(input.dataset.id));
    if (!m) return;

    m.name = name;
    saveMembers();
    renderMembers();
    renderPayerOptions();
    renderSplitOptions();
    render();
});

// 添加成员
$("#member-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const name = $("#member-name").value.trim();

    if (name === "") {
        alert("写个名字");
        return;
    }
    if (members.length >= MAX_MEMBERS) {
        alert("最多 8 个人");
        return;
    }
    if (members.some((m) => m.name === name)) {
        alert("这个名字已经有了");
        return;
    }

    members.push({ id: nextId(), name });
    saveMembers();
    $("#member-name").value = "";
    renderMembers();
    renderPayerOptions();
    renderSplitOptions();
    render();
});

// 记一笔
$("#expense-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const payerId = Number($("#payer").value);
    const yuan = Number($("#amount").value);
    const desc = $("#desc").value.trim();

    if (!Number.isFinite(yuan) || yuan <= 0) {
        alert("金额要大于 0");
        return;
    }
    if (desc === "") {
        alert("写一下买了什么");
        return;
    }

    const splitAmong = Array.from(
        document.querySelectorAll("#split-options input:checked")
    ).map((cb) => Number(cb.value));

    if (splitAmong.length === 0) {
        alert("至少选一个分摊人");
        return;
    }

    expenses.push({
        id: nextId(),
        payerId,
        amount: Math.round(yuan * 100),
        desc,
        splitAmong,
    });

    event.target.reset();
    renderSplitOptions();
    saveExpenses();
    render();
});

// 删除账目
$("#expense-list").addEventListener("click", (event) => {
    const btn = event.target.closest(".expense-del");
    if (!btn) return;

    const id = Number(btn.dataset.id);
    const index = expenses.findIndex((e) => e.id === id);
    if (index === -1) return;

    expenses.splice(index, 1);
    saveExpenses();
    render();
});

/* 首次渲染 */
renderMembers();
renderPayerOptions();
renderSplitOptions();
render();
