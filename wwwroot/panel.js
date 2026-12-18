"use strict";

const search = document.querySelector("input[type=search]");
const filters = document.querySelectorAll("[data-filter]");
const devices = document.querySelectorAll("article[data-status]");
function filterDevices() {
    const status = document.querySelector('[aria-pressed="true"]').dataset.filter;
    const query = search.value.trim().toLowerCase();
    let visible = 0;
    for (const device of devices) {
        device.hidden = (status !== "all" && status !== device.dataset.status)
            || !device.dataset.query.toLowerCase().includes(query);
        if (!device.hidden) visible++;
    }
    document.querySelector("#empty").hidden = visible > 0;
}
search?.addEventListener("input", filterDevices);
for (const tab of filters) {
    tab.onclick = () => {
        for (const item of filters) item.setAttribute("aria-pressed", String(item === tab));
        filterDevices();
    };
}

for (const time of document.querySelectorAll("time")) {
    const date = new Date(time.dateTime);
    time.title = "Last seen " + date.toLocaleString();
    time.textContent = "Last seen " + date.toLocaleString(undefined, {
        day: "numeric", month: "short", hour: "2-digit", minute: "2-digit",
        year: date.getFullYear() !== new Date().getFullYear() ? "numeric" : undefined
    });
}

const toast = document.querySelector("#toast");
let hideToast;
for (const button of document.querySelectorAll("[data-copy]")) {
    button.onclick = async () => {
        clearTimeout(hideToast);
        (button.closest("dialog") || document.body).append(toast);
        try {
            await navigator.clipboard.writeText(button.dataset.copy);
            toast.textContent = "Copied";
        } catch {
            toast.textContent = "Copy failed. Select the text to copy it.";
        }
        hideToast = setTimeout(() => toast.textContent = "", 1800);
    };
}

for (const dialog of document.querySelectorAll("dialog")) {
    const close = document.createElement("button");
    close.className = "icon close";
    close.setAttribute("aria-label", "Close");
    close.innerHTML = '<svg><use href="#close"/></svg>';
    close.onclick = () => dialog.close();
    dialog.prepend(close);
    dialog.onclick = event => {
        if (event.target !== dialog) return;
        const bounds = dialog.getBoundingClientRect();
        if (event.clientX < bounds.left || event.clientX > bounds.right ||
            event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
    };
    dialog.onclose = () => {
        if (dialog.contains(toast)) toast.textContent = "";
    };
}
for (const button of document.querySelectorAll("[data-close]")) {
    button.onclick = () => button.closest("dialog").close();
}
for (const button of document.querySelectorAll("[data-open]")) {
    button.onclick = () => {
        button.closest("dialog")?.close();
        document.getElementById(button.dataset.open).showModal();
    };
}

// Keep previously approved routes, even when a device stops advertising them.
const options = document.querySelector("#options");
const cidr = document.querySelector("#cidr");
const defaults = ["0.0.0.0/0", "::/0"];
function addOption(label, routes, checked) {
    const row = document.createElement("label");
    const box = document.createElement("input");
    box.type = "checkbox";
    box.checked = checked;
    box.value = JSON.stringify(routes);
    row.append(box, label);
    options.append(row);
    return box;
}

for (const button of document.querySelectorAll(".manage")) {
    button.onclick = () => {
        const {id, name, available, approved} = button.dataset;
        for (const title of document.querySelectorAll("[data-current]")) title.textContent = name;
        for (const field of document.querySelectorAll("input[name=id]")) field.value = id;
        document.querySelector("input[name=name]").value = name;

        const advertised = JSON.parse(available);
        const allowed = JSON.parse(approved);
        const exit = defaults.filter(route => allowed.includes(route));
        options.replaceChildren();
        cidr.value = "";
        cidr.setCustomValidity("");
        if (exit.length || defaults.some(route => advertised.includes(route))) {
            const box = addOption("Exit node", exit.length ? exit : defaults, exit.length > 0);
            box.onchange = () => box.value = JSON.stringify(defaults);
        }
        for (const route of new Set([...advertised, ...allowed])) {
            if (defaults.includes(route)) continue;
            const suffix = advertised.includes(route) ? "" : " · not advertised";
            addOption(route + suffix, [route], allowed.includes(route));
        }
        document.querySelector("#actions").showModal();
    };
}

if (cidr) {
    function addRoute() {
        const route = cidr.value.trim();
        const match = route.match(/^([0-9a-f:.]+)\/(\d{1,3})$/i);
        const ipv6 = match && match[1].includes(":");
        const valid = match && (ipv6
            ? URL.canParse("http://[" + match[1] + "]/") && Number(match[2]) <= 128
            : match[1].split(".").length === 4 && match[1].split(".").every(
                part => /^\d{1,3}$/.test(part) && Number(part) <= 255) && Number(match[2]) <= 32);
        if (!valid) {
            cidr.setCustomValidity("Use CIDR notation, e.g. 10.0.0.0/24");
            cidr.reportValidity();
            return false;
        }
        const existing = [...options.querySelectorAll("input")].find(box => JSON.parse(box.value).includes(route));
        if (existing) existing.checked = true;
        else addOption(route, [route], true);
        cidr.value = "";
        return true;
    }
    cidr.oninput = () => cidr.setCustomValidity("");
    cidr.nextElementSibling.onclick = addRoute;
    cidr.onkeydown = event => {
        if (event.key === "Enter") {
            event.preventDefault();
            addRoute();
        }
    };
    cidr.form.onsubmit = event => {
        if (cidr.value.trim() && !addRoute()) return event.preventDefault();
        const routes = [...options.querySelectorAll(":checked")].flatMap(box => JSON.parse(box.value));
        cidr.form.elements.routes.value = JSON.stringify(routes);
    };
}
