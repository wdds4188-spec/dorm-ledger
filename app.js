const members = [
    { id: 1, name: "我" },
    { id: 2, name: "室友A" },
    { id: 3, name: "室友B" },
];

const STORAGE_KEY = "dorm-ledger:v1";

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

const expenses = loadExpenses() ?? [
    { id: 1, payerId: 1, amount: 3600, desc: "洗衣液", splitAmong: [1, 2, 3] },
    { id: 2, payerId: 2, amount: 4800, desc: "电费", splitAmong: [1, 2, 3] },
    { id: 3, payerId: 3, amount: 2400, desc: "垃圾袋", splitAmong: [1, 3] },
];

function computeBalances() {
    const paid = {};
    const owed = {};
    for (const m of members) { paid[m.id] = 0; owed[m.id] = 0; }

    for (const e of expenses) {
        paid[e.payerId] += e.amount;
        const n = e.splitAmong.length;
        const base = Math.floor(e.amount / n);
        owed[e.payerId] += e.amount - base * n;
        for (const id of e.splitAmong) owed[id] += base;
    }
    return { paid, owed };
}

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
    let i = 0, j = 0;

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

console.log(settle());

function computeBalances() {
    const paid = {};
    const owed = {};
    for (const m of members) { paid[m.id] = 0; owed[m.id] = 0; }

    for (const e of expenses) {
        paid[e.payerId] += e.amount;
        const n = e.splitAmong.length;
        const base = Math.floor(e.amount / n);
        owed[e.payerId] += e.amount - base * n;
        for (const id of e.splitAmong) owed[id] += base;
    }
    return { paid, owed };
}

const $ = (s) => document.querySelector(s);

function nameOf(id) {
    const m = members.find((m) => m.id === id);
    return m ? m.name : "未知";
}

function renderPayerOptions() {
    const select = $("#payer");
    select.innerHTML = "";
    for (const m of members) {
        const opt = document.createElement("option");
        opt.value = m.id;          // 注意：value 存进去会变成字符串
        opt.textContent = m.name;
        select.appendChild(opt);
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

    if (expenses.length === 0) { box.textContent = "还没有账目，先记一笔。"; return; }

    const transfers = settle();
    if (transfers.length === 0) { box.textContent = "都结清了，谁也不欠谁。"; return; }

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

renderPayerOptions();
render();


function nextId() {
    return Date.now();
}

$("#expense-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const payerId = Number($("#payer").value);
    const yuan = Number($("#amount").value);
    const desc = $("#desc").value.trim();

    if (!Number.isFinite(yuan) || yuan <= 0) { alert("金额要大于 0"); return; }
    if (desc === "") { alert("写一下买了什么"); return; }

    expenses.push({
        id: nextId(),
        payerId,
        amount: Math.round(yuan * 100),
        desc,
        splitAmong: members.map((m) => m.id),
    });

    event.target.reset();
    saveExpenses();
    render();
});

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
