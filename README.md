# Cuenta regresiva de cumpleaños 🎆

Página web estática: ponés una fecha de cumpleaños y muestra cuánto falta.
Cuando llega a cero suena una alarma (bip-bip + "Cumpleaños feliz") y arrancan los fuegos artificiales.

- Sin dependencias ni build: HTML, CSS y JavaScript puro.
- Alarma generada con Web Audio (no hay archivos de audio).
- Fuegos artificiales con `<canvas>`.
- Fuentes incluidas en `fonts/` (funciona sin Google Fonts).

## Estructura

```
index.html
style.css
script.js
fonts/   (Big Shoulders Display y Karla, licencia OFL)
```

## Publicar en GitHub Pages

### Opción A: desde la web de GitHub

1. Creá un repositorio público nuevo, por ejemplo `cumple`.
2. **Add file → Upload files** y arrastrá todo el contenido de esta carpeta (incluida `fonts/`).
3. **Commit changes**.
4. **Settings → Pages → Build and deployment**:
   - Source: **Deploy from a branch**
   - Branch: **main** / **(root)** → **Save**
5. En 1–2 minutos queda online en `https://TU-USUARIO.github.io/cumple/`.

### Opción B: con git

```bash
cd cumple
git init
git add .
git commit -m "Cuenta regresiva de cumpleaños"
git branch -M main
git remote add origin https://github.com/TU-USUARIO/cumple.git
git push -u origin main
```

Después activá Pages igual que en el paso 4.

## Link compartible

Al empezar la cuenta, la dirección se actualiza con los datos:

```
https://TU-USUARIO.github.io/cumple/?n=Ana&f=2000-12-25&h=00:00
```

| Parámetro | Qué es | Obligatorio |
|-----------|--------|-------------|
| `f` | Fecha `AAAA-MM-DD` (de nacimiento o del cumple) | Sí |
| `n` | Nombre | No |
| `h` | Hora de la alarma `HH:MM` (por defecto `00:00`) | No |

El botón **Copiar link** copia esa dirección (en el celular abre el menú de compartir).

## Cómo funciona

- Si la fecha ya pasó (fecha de nacimiento), cuenta hasta el próximo cumple y muestra la edad que cumple.
- Si la fecha es futura, cuenta hasta esa fecha exacta.
- El 29 de febrero se festeja el 28 en años no bisiestos.
- El día del cumple la página queda en modo festejo durante 24 h y después pasa sola a la cuenta del año siguiente.
- La hora es la local del dispositivo de quien abre la página.
- La última fecha usada queda guardada en el navegador (`localStorage`).
- **Probar con 10 segundos** muestra la celebración completa sin tocar la fecha guardada.

## Limitaciones del navegador

- **La alarma suena solo si la página está abierta** (puede estar en otra pestaña, pero no cerrada).
- Los navegadores no dejan reproducir sonido sin un toque previo. Si se abre la página desde un link, hay que tocar **Activar sonido** una vez.
- En celulares, si la pantalla se bloquea el navegador puede pausar el audio. La página pide mantener la pantalla encendida (Wake Lock) cuando el navegador lo permite.
- Tecla `Esc` apaga la alarma.

## Personalizar

- Colores: variables al principio de `style.css` (`--gold`, `--ember`, `--night`, …).
- Duración máxima de la alarma: `Sound.startAlarm(maxMs = 120000)` en `script.js`.
- Volumen general: `this.master.gain.value = 0.7` en `script.js`.
