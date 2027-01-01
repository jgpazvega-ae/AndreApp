/* Todo ocurre en el teléfono: la foto se guarda en IndexedDB y la imagen se arma en un canvas. */
(() => {
  "use strict";

  const BUILT_IN = [
    { id: "yuan-plus", name: "BYD Yuan Plus", color: "#0f6e6a", body: "suv" },
    { id: "traverse", name: "Chevrolet Traverse 2022", color: "#1f3a5f", body: "suv-grande" },
    { id: "tracker", name: "Chevrolet Tracker", color: "#7a1f2b", body: "suv" },
    { id: "mg5", name: "MG5", color: "#3b3f46", body: "sedan" },
  ];
  /* Siluetas genéricas propias (carrocería y ejes), solo para cuando no hay foto. */
  const BODIES = {
    sedan: {
      path: "M150 650 L160 570 Q175 525 300 505 L420 415 Q450 395 500 395 L660 395 Q710 398 760 440 L830 505 Q930 515 930 575 L930 650 Z",
      glass:
        "M345 500 L438 424 Q455 413 485 413 L570 413 L570 500 Z M595 413 L665 413 Q705 416 745 448 L795 500 L595 500 Z",
      wheels: [310, 780],
    },
    suv: {
      path: "M165 650 L170 540 Q185 490 300 475 L385 365 Q405 345 450 345 L760 345 Q820 348 850 400 L905 500 Q925 520 920 650 Z",
      glass:
        "M325 470 L400 375 Q415 365 450 365 L570 365 L570 470 Z M595 365 L750 365 Q805 368 832 410 L865 470 L595 470 Z",
      wheels: [320, 765],
    },
    "suv-grande": {
      path: "M130 650 L135 525 Q150 475 280 460 L370 330 Q390 310 440 310 L850 310 Q910 312 925 365 L950 650 Z",
      glass:
        "M312 455 L385 342 Q400 330 440 330 L545 330 L545 455 Z M570 330 L720 330 L720 455 L570 455 Z M745 330 L850 330 Q895 332 905 370 L915 455 L745 455 Z",
      wheels: [295, 790],
    },
  };
  const MAX_SIDE = 2048;
  const SIZE = 1080;
  const $ = (id) => document.getElementById(id);
  const ctx = $("card").getContext("2d");

  const loadCustom = () => {
    try {
      const list = JSON.parse(localStorage.getItem("mi-auto:custom") ?? "[]");
      return Array.isArray(list) ? list : [];
    } catch {
      return [];
    }
  };
  let custom = loadCustom();
  const vehicles = () => [...BUILT_IN, ...custom];

  let vehicle = BUILT_IN[0];
  let data = {};
  let image = null;
  let loadToken = 0;
  let db = null;

  const defaults = () => ({ name: vehicle.name, color: vehicle.color, zoom: 1, x: 0, y: 0, photo: null });

  const openDb = () =>
    new Promise((resolve) => {
      try {
        const request = indexedDB.open("mi-auto", 1);
        request.onupgradeneeded = () => request.result.createObjectStore("vehicles");
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });

  const read = (id) =>
    new Promise((resolve) => {
      if (!db) return resolve(undefined);
      const request = db.transaction("vehicles").objectStore("vehicles").get(id);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(undefined);
    });

  const say = (text) => {
    $("status").textContent = text;
  };

  const persist = () => {
    const failed = () => say("No se pudo guardar en este teléfono (¿navegación privada o sin espacio?).");
    if (!db) return failed();
    try {
      const transaction = db.transaction("vehicles", "readwrite");
      transaction.objectStore("vehicles").put(data, vehicle.id);
      transaction.onabort = failed;
    } catch {
      failed();
    }
  };

  const decode = (blob) =>
    new Promise((resolve) => {
      if (!blob) return resolve(null);
      const url = URL.createObjectURL(blob);
      const img = new Image();
      const done = (result) => {
        URL.revokeObjectURL(url);
        resolve(result);
      };
      img.onload = () => done(img);
      img.onerror = () => done(null);
      img.src = url;
    });

  const newCanvas = (width, height) => Object.assign(document.createElement("canvas"), { width, height });

  /* Reduce la foto antes de guardarla y, si es un recorte (fondo transparente), le quita el margen vacío. */
  const prepare = async (file) => {
    const source = await decode(file);
    if (!source) return null;
    const scale = Math.min(1, MAX_SIDE / Math.max(source.naturalWidth, source.naturalHeight));
    const full = newCanvas(Math.round(source.naturalWidth * scale), Math.round(source.naturalHeight * scale));
    const context = full.getContext("2d", { willReadFrequently: true });
    context.drawImage(source, 0, 0, full.width, full.height);

    const pixels = context.getImageData(0, 0, full.width, full.height).data;
    let clear = 0;
    let left = full.width;
    let top = full.height;
    let right = 0;
    let bottom = 0;
    for (let y = 0; y < full.height; y++) {
      for (let x = 0; x < full.width; x++) {
        const alpha = pixels[(y * full.width + x) * 4 + 3];
        if (alpha < 16) clear++;
        else {
          left = Math.min(left, x);
          right = Math.max(right, x);
          top = Math.min(top, y);
          bottom = Math.max(bottom, y);
        }
      }
    }
    const cutout = clear > full.width * full.height * 0.05 && right > left && bottom > top;
    let result = full;
    if (cutout) {
      result = newCanvas(right - left + 1, bottom - top + 1);
      result.getContext("2d").drawImage(full, -left, -top);
    }
    const photo = await new Promise((resolve) => result.toBlob(resolve, cutout ? "image/png" : "image/jpeg", 0.92));
    return photo && { photo, cutout };
  };

  const drawBackdrop = () => {
    ctx.fillStyle = data.color;
    ctx.fillRect(0, 0, SIZE, SIZE);
    const light = ctx.createRadialGradient(SIZE / 2, 420, 60, SIZE / 2, 420, 780);
    light.addColorStop(0, "rgba(255,255,255,0.28)");
    light.addColorStop(1, "rgba(0,0,0,0.45)");
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, SIZE, SIZE);
  };

  const drawShadow = (x, y, width) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, 0.09);
    const shadow = ctx.createRadialGradient(0, 0, 0, 0, 0, width / 2);
    shadow.addColorStop(0, "rgba(0,0,0,0.65)");
    shadow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = shadow;
    ctx.fillRect(-width / 2, -width / 2, width, width);
    ctx.restore();
  };

  const drawSilhouette = () => {
    const { path, glass, wheels } = BODIES[vehicle.body] ?? BODIES.suv;
    drawShadow(SIZE / 2, 722, 900);
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    ctx.fill(new Path2D(path));
    ctx.fillStyle = "rgba(16,30,45,0.78)";
    ctx.fill(new Path2D(glass));
    for (const wheel of wheels) {
      for (const [radius, fill] of [
        [78, "#11151a"],
        [38, "#c9ced6"],
      ]) {
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.arc(wheel, 645, radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  };

  const drawCutout = () => {
    const fit = Math.min(980 / image.naturalWidth, 620 / image.naturalHeight) * data.zoom;
    const width = image.naturalWidth * fit;
    const height = image.naturalHeight * fit;
    const left = (SIZE - width) / 2 + data.x * 300;
    const top = 480 - height / 2 + data.y * 300;
    drawShadow(left + width / 2, top + height, width * 1.1);
    ctx.drawImage(image, left, top, width, height);
  };

  const drawPhoto = () => {
    const scale = Math.max(SIZE / image.naturalWidth, SIZE / image.naturalHeight) * data.zoom;
    const width = image.naturalWidth * scale;
    const height = image.naturalHeight * scale;
    const slackX = (width - SIZE) / 2;
    const slackY = (height - SIZE) / 2;
    ctx.drawImage(image, -slackX + data.x * slackX, -slackY + data.y * slackY, width, height);
    const shade = ctx.createLinearGradient(0, 640, 0, SIZE);
    shade.addColorStop(0, "rgba(0,0,0,0)");
    shade.addColorStop(1, "rgba(0,0,0,0.8)");
    ctx.fillStyle = shade;
    ctx.fillRect(0, 640, SIZE, SIZE - 640);
  };

  const draw = () => {
    drawBackdrop();
    if (!image) drawSilhouette();
    else if (data.cutout) drawCutout();
    else drawPhoto();

    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";
    ctx.font = "700 76px -apple-system, system-ui, sans-serif";
    ctx.fillText(data.name, SIZE / 2, 930, 960);
  };

  const syncControls = () => {
    $("zoom").min = data.cutout ? 0.6 : 1;
    $("zoom").max = data.cutout ? 1.8 : 3;
    $("remove").hidden = !custom.some((v) => v.id === vehicle.id);
    for (const key of ["name", "color", "zoom", "x", "y"]) $(key).value = data[key];
    $("adjust").hidden = !image;
    $("photo").value = "";
  };

  const select = async (id) => {
    const token = ++loadToken;
    const next = vehicles().find((v) => v.id === id) ?? BUILT_IN[0];
    const stored = await read(next.id);
    const nextImage = await decode(stored?.photo);
    if (token !== loadToken) return;
    vehicle = next;
    data = { ...defaults(), ...stored };
    image = nextImage;
    say("");
    $("vehicle").value = vehicle.id;
    syncControls();
    draw();
    try {
      localStorage.setItem("mi-auto:last", vehicle.id);
    } catch {
      /* Navegación privada: solo se pierde la última selección. */
    }
  };

  const fillList = () => $("vehicle").replaceChildren(...vehicles().map((v) => new Option(v.name, v.id)));

  const saveCustom = () => {
    try {
      localStorage.setItem("mi-auto:custom", JSON.stringify(custom));
    } catch {
      say("No se pudo guardar la lista de autos en este teléfono.");
    }
  };

  const usePhoto = async (file) => {
    const token = loadToken;
    say("Preparando la imagen…");
    const prepared = await prepare(file);
    const decoded = prepared && (await decode(prepared.photo));
    if (token !== loadToken) return;
    if (!decoded) return say("No pude abrir esa imagen. Prueba con otra.");
    image = decoded;
    Object.assign(data, prepared, { zoom: 1, x: 0, y: 0 });
    say(prepared.cutout ? "Recorte listo." : "Foto lista.");
    syncControls();
    draw();
    persist();
    /* Pide a Safari que no borre las fotos si el teléfono anda corto de espacio. */
    navigator.storage?.persist?.();
  };

  $("vehicle").addEventListener("change", (event) => select(event.target.value));

  for (const key of ["name", "color", "zoom", "x", "y"]) {
    $(key).addEventListener("input", (event) => {
      const { value, type } = event.target;
      data[key] = type === "range" ? Number(value) : value;
      draw();
      persist();
    });
  }

  $("photo").addEventListener("change", (event) => {
    const file = event.target.files[0];
    if (file) usePhoto(file);
  });

  $("paste").addEventListener("click", async () => {
    try {
      for (const item of await navigator.clipboard.read()) {
        const type = item.types.find((t) => t.startsWith("image/"));
        if (type) return usePhoto(await item.getType(type));
      }
      say("No hay ninguna imagen copiada. Primero copia el auto desde la app Fotos.");
    } catch {
      say("No se pudo pegar. Vuelve a intentarlo y toca Pegar cuando aparezca.");
    }
  });

  $("add").addEventListener("click", () => {
    const name = window.prompt("Nombre del auto")?.trim().slice(0, 32);
    if (!name) return;
    const id = `auto-${Date.now()}`;
    custom.push({ id, name, color: "#2d4a2b", body: "suv" });
    saveCustom();
    fillList();
    select(id);
  });

  $("remove").addEventListener("click", () => {
    if (!window.confirm(`¿Quitar "${vehicle.name}" y su foto?`)) return;
    custom = custom.filter((v) => v.id !== vehicle.id);
    saveCustom();
    if (db) db.transaction("vehicles", "readwrite").objectStore("vehicles").delete(vehicle.id);
    fillList();
    select(BUILT_IN[0].id);
  });

  const download = (file) => {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(file);
    link.download = file.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    say("Imagen descargada.");
  };

  $("save").addEventListener("click", async () => {
    /* Síncrono a propósito: Safari solo abre el menú de compartir justo después del toque.
       JPEG y no PNG: es el formato que el widget de Fotos muestra sin problemas. */
    const bytes = Uint8Array.from(atob($("card").toDataURL("image/jpeg", 0.92).split(",")[1]), (c) => c.charCodeAt(0));
    const file = new File([bytes], `${vehicle.id}.jpg`, { type: "image/jpeg" });
    if (!navigator.canShare?.({ files: [file] })) return download(file);
    try {
      await navigator.share({ files: [file] });
    } catch (error) {
      if (error.name !== "AbortError") say("No se pudo abrir el menú para guardar.");
    }
  });

  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});

  openDb().then((opened) => {
    db = opened;
    let last = null;
    try {
      last = localStorage.getItem("mi-auto:last");
    } catch {
      /* Sin almacenamiento local. */
    }
    fillList();
    select(last);
  });
})();
