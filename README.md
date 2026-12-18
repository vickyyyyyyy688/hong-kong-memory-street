# A Film Fades, An Object Stays

[Explore Hong Kong Memory Street](https://vickyyyyyyy688.github.io/hong-kong-memory-street/)

A floating Hong Kong street holds six objects from the movies. Move between the shop signs and look for the objects that carry a memory. A bowl of rice brings back the Jumbo Floating Restaurant. Move the timeline between 1996 and 2022 to see what remains.

## Explore

- Choose **START** to fly into the street. Drag to orbit, then use **+** and **−** to look closer or move back.
- Click or tap an object to collect it. The six dots track your discoveries.
- Choose **Memories** to revisit a scene. Return to the street to keep exploring.

## Run locally

From the repository root, start a local web server with Python 3.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [the street](http://127.0.0.1:8000/) in a modern browser with WebGL 2 enabled. The models, textures, fonts and JavaScript modules load from this repository. The first visit downloads the 3D scene and may take a moment.

## Project files

- `index.html` opens the animated title sequence. `scene.html` opens the street directly.
- `assets/` contains the scene, model chunks, typography and memory interactions. Keep the binary chunks in their original order and location.
- Third-party notices are included with [Three.js](assets/vendor/three-license.txt), [fflate](assets/vendor/fflate-license.txt) and [Silkscreen](assets/fonts/OFL.txt).
