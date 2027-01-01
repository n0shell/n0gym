<p align="center">
  <img src="icons/icon-192.png" alt="" width="72">
</p>

<h1 align="center">n0gym</h1>

<p align="center">
  Registra tus entrenamientos, organiza tus rutinas y mira cómo progresas.<br>
  Sin cuenta, sin conexión y con tus datos solo en tu dispositivo.
</p>

<p align="center">
  <a href="https://n0gym.n0shell.es"><b>Probar n0gym</b></a> &nbsp;&nbsp;
  <a href="https://github.com/n0shell/n0gym/releases/latest/download/n0gym.apk">Descargar APK</a> &nbsp;&nbsp;
  <a href="https://discord.gg/rECDwZdgbp">Discord</a>
</p>

<br>

<p align="center">
  <img src="capturas/inicio.png" alt="Inicio: la rutina que toca hoy, la racha y tus rutinas" width="30%">
  &nbsp;
  <img src="capturas/entrenamiento.png" alt="Entrenamiento en marcha, con series, pesos y temporizador de descanso" width="30%">
  &nbsp;
  <img src="capturas/progreso.png" alt="Progreso en press banca, con gráfica y récords" width="30%">
</p>

<p align="center"><sub>Capturas con datos de ejemplo.</sub></p>

### Qué hace

- **Te dice qué toca hoy.** Propone la rutina que más tiempo llevas sin hacer y muestra tu racha, tus sesiones y tu volumen.
- **Enseña tu progreso.** Gráficas de peso máximo, 1RM estimado, volumen y repeticiones, con aviso cuando superas un récord.
- **Cronometra el descanso.** Pita al terminar y mantiene la pantalla encendida. En Android avisa aunque el móvil esté bloqueado.
- **Comparte rutinas.** Por archivo `.n0r`, con sus fotos, o con un enlace. A quien la recibe se le suma a las suyas, sin borrar nada.
- **Calcula los discos** que van en cada lado de la barra.
- **Guarda tu peso y tus medidas**, en kg y cm o en lb y pulgadas.
- **Hace copias de seguridad** en un solo archivo `.n0gym` con todo: rutinas, fotos, historial y ajustes.

### Instalar

**Android**

1. Descarga [n0gym.apk](https://github.com/n0shell/n0gym/releases/latest/download/n0gym.apk).
2. Si el móvil te lo pide, permite instalar apps de fuentes desconocidas.
3. Ábrelo e instálalo.

**iPhone**

1. Abre [n0gym.n0shell.es](https://n0gym.n0shell.es) en Safari.
2. Pulsa **Compartir** y luego **Añadir a pantalla de inicio**.

**Ordenador**

Abre [n0gym.n0shell.es](https://n0gym.n0shell.es) en el navegador.

> [!WARNING]
> **¿Tienes en Android la 3.0 o anterior, o la primera 3.1 (la del icono en blanco)?** Como soy tonto, no hice backup de las claves y se jodió el disco duro donde tenía el proyecto 🤡, así que la 3.1 actual va firmada con una clave nueva y hay que desinstalar la anterior. Tú no seas como yo: **antes de desinstalar**, exporta tus datos (**Ajustes → Copia de seguridad**) y guarda el archivo fuera de la app; después desinstálala, instala la nueva y restaura la copia. Si desinstalas sin copia, pierdes tus entrenamientos. Solo hace falta una vez.

### Colaborar

¿Una idea, un fallo o algo que mejorar? Cuéntalo en [Discord](https://discord.gg/rECDwZdgbp).

<details>
<summary><b>Para quien programa</b></summary>

<br>

HTML, CSS y JavaScript sin dependencias ni compilación. Los datos se guardan en IndexedDB, y la app de Android se empaqueta con Capacitor.

```bash
git clone https://github.com/n0shell/n0gym.git
cd n0gym
npx http-server . -p 8080 -c-1
```

Abre [localhost:8080](http://localhost:8080). Para compilar el APK, sigue el [README de Android](android-app/README.md).

| Ruta | Contenido |
|------|-----------|
| `/` | La app web, publicada con GitHub Pages |
| `lang/` | Traducciones: es, de, fr, pt, ru, zh, hi |
| `icons/` | Iconos de la app (`icon.svg` es el original) |
| `config.js` | Única fuente de la versión, para la web, el service worker y el APK |
| `sw.js` | Uso sin conexión: con red, sirve siempre lo último publicado |
| `android-app/` | Proyecto de Capacitor que mete la web en un APK |

</details>

### Licencia

Copyright © 2026 n0shell

n0gym es software libre, con licencia [GPL-3.0](LICENSE): puedes usarlo, estudiarlo, modificarlo y compartirlo. Si distribuyes una versión modificada, tiene que llevar la misma licencia e incluir su código.

Se ofrece sin ninguna garantía. Las dependencias de terceros (Capacitor, AndroidX y Gradle) conservan sus propias licencias.
