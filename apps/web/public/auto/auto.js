/* Todo ocurre en el teléfono: la foto se guarda en IndexedDB y la imagen se arma en un canvas. */
(() => {
  "use strict";

  const VEHICLES = [
    { id: "yuan-plus", name: "BYD Yuan Plus", color: "#0f6e6a" },
    { id: "traverse", name: "Chevrolet Traverse 2022", color: "#1f3a5f" },
    { id: "tracker", name: "Chevrolet Tracker", color: "#7a1f2b" },
    { id: "mg5", name: "MG5", color: "#3b3f46" },
    { id: "otro", name: "Mi auto", color: "#2d4a2b" },
  ];
  const SIZE = 1080;
  const $ = (id) => document.getElementById(id);
  const ctx = $("card").getContext("2d");

  let vehicle = VEHICLES[0];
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

  const persist = () => {
    if (db) db.transaction("vehicles", "readwrite").objectStore("vehicles").put(data, vehicle.id);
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

  /* Silueta genérica para cuando todavía no hay foto. */
  const drawSilhouette = () => {
    ctx.fillStyle = "rgba(255,255,255,0.9)";
    ctx.beginPath();
    ctx.moveTo(170, 640);
    ctx.lineTo(185, 540);
    ctx.quadraticCurveTo(200, 500, 300, 485);
    ctx.lineTo(390, 380);
    ctx.quadraticCurveTo(410, 360, 450, 360);
    ctx.lineTo(700, 360);
    ctx.quadraticCurveTo(740, 362, 765, 390);
    ctx.lineTo(850, 485);
    ctx.quadraticCurveTo(915, 500, 915, 550);
    ctx.lineTo(915, 640);
    ctx.closePath();
    ctx.fill();
    for (const wheel of [320, 760]) {
      ctx.fillStyle = "#11151a";
      ctx.beginPath();
      ctx.arc(wheel, 645, 78, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#c9ced6";
      ctx.beginPath();
      ctx.arc(wheel, 645, 36, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  const draw = () => {
    ctx.fillStyle = data.color;
    ctx.fillRect(0, 0, SIZE, SIZE);

    if (image) {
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
    } else {
      drawSilhouette();
    }

    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";
    ctx.font = "700 76px -apple-system, system-ui, sans-serif";
    ctx.fillText(data.name, SIZE / 2, 930, 960);
  };

  const syncControls = () => {
    for (const key of ["name", "color", "zoom", "x", "y"]) $(key).value = data[key];
    $("adjust").hidden = !image;
    $("photo").value = "";
  };

  const select = async (id) => {
    const token = ++loadToken;
    const next = VEHICLES.find((v) => v.id === id) ?? VEHICLES[0];
    const stored = await read(next.id);
    const nextImage = await decode(stored?.photo);
    if (token !== loadToken) return;
    vehicle = next;
    data = { ...defaults(), ...stored };
    image = nextImage;
    $("status").textContent = "";
    syncControls();
    draw();
    try {
      localStorage.setItem("mi-auto:last", vehicle.id);
    } catch {
      /* Navegación privada: solo se pierde la última selección. */
    }
  };

  $("vehicle").append(...VEHICLES.map((v) => new Option(v.name, v.id)));
  $("vehicle").addEventListener("change", (event) => select(event.target.value));

  for (const key of ["name", "color", "zoom", "x", "y"]) {
    $(key).addEventListener("input", (event) => {
      const { value, type } = event.target;
      data[key] = type === "range" ? Number(value) : value;
      draw();
      persist();
    });
  }

  $("photo").addEventListener("change", async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    const token = loadToken;
    const decoded = await decode(file);
    if (token !== loadToken) return;
    if (!decoded) {
      $("status").textContent = "No pude abrir esa imagen. Prueba con otra.";
      return;
    }
    image = decoded;
    Object.assign(data, { photo: file, zoom: 1, x: 0, y: 0 });
    syncControls();
    draw();
    persist();
  });

  $("save").addEventListener("click", () => {
    /* JPEG y no PNG: es el formato que el widget de Fotos muestra sin problemas. */
    $("card").toBlob(
      async (blob) => {
        const file = new File([blob], `${vehicle.id}.jpg`, { type: "image/jpeg" });
        if (navigator.canShare?.({ files: [file] })) {
          try {
            await navigator.share({ files: [file] });
          } catch (error) {
            if (error.name !== "AbortError") $("status").textContent = "No se pudo abrir el menú para guardar.";
          }
          return;
        }
        const link = document.createElement("a");
        link.href = URL.createObjectURL(file);
        link.download = file.name;
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 1000);
        $("status").textContent = "Imagen descargada.";
      },
      "image/jpeg",
      0.92,
    );
  });

  openDb().then((opened) => {
    db = opened;
    let last = null;
    try {
      last = localStorage.getItem("mi-auto:last");
    } catch {
      /* Sin almacenamiento local. */
    }
    $("vehicle").value = VEHICLES.some((v) => v.id === last) ? last : VEHICLES[0].id;
    select($("vehicle").value);
  });
})();
