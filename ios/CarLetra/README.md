# Letra: letra sincronizada de Apple Music en CarPlay

App propia para iPhone (iOS 26 o posterior). Muestra la línea que se está cantando en el Dashboard de CarPlay
mediante una actividad en vivo. Funciona solo con Apple Music.

**Privacidad:** la app no tiene cuentas ni analíticas. Su única conexión es a [lrclib.net](https://lrclib.net), a quien
le envía título, artista, álbum y duración de la canción. La herramienta de instalación es aparte (ver abajo).

## Instalar desde Windows (Apple ID gratuito)

Se usa [AltStore](https://altstore.io), un programa de terceros que pide tu Apple ID para firmar la app. Si no quieres
usar tu cuenta principal, crea un Apple ID solo para esto.

1. En la PC instala **iTunes** e **iCloud** descargados desde apple.com (no las versiones de Microsoft Store).
2. Instala **AltServer** desde altstore.io y ábrelo.
3. Conecta el iPhone por cable, toca **Confiar**, y en AltServer elige **Install AltStore**.
4. En el iPhone: **Ajustes → Privacidad y seguridad → Modo de desarrollador** (actívalo) y en
   **Ajustes → General → VPN y gestión de dispositivos** confía en tu Apple ID.
5. En el iPhone, descarga `CarLetra-ipa` (GitHub → Actions → _App iOS "Letra"_ → la ejecución más reciente →
   Artifacts) y descomprímelo en Archivos.
6. En AltStore: **My Apps → +** y elige `CarLetra.ipa`.

Con Apple ID gratuito la firma vence a los **7 días**. AltStore la renueva si la PC con AltServer está encendida en la
misma red Wi-Fi.

## Usar

1. Abre **Letra**, toca **Iniciar** y permite el acceso a Apple Music y las actividades en vivo.
2. Pon música y conecta CarPlay. La letra aparece en el Dashboard.
3. Si va adelantada o atrasada, ajusta **Adelantar letra**.
4. Opcional: en **Atajos → Automatización → CarPlay**, agrega **Iniciar letra** al conectarse y **Detener letra** al
   desconectarse. Sin música durante 30 minutos, la app se detiene sola.

No cierres la app deslizándola hacia arriba: se detiene la letra.

## Compilar

GitHub Actions genera el `.ipa` (`.github/workflows/ios-carletra.yml`). En una Mac: `xcodegen generate` y abrir
`CarLetra.xcodeproj`.
