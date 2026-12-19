# Credits

Third-party material that ships in this repository or in the site built from it.
This repository's own licence is in [LICENSE](LICENSE).

## 3D models

The M5Stack product models in `public/project-files/m5stack-product-demo/3d-objects/`
are derived from vendor meshes. They were converted to GLB by the pipeline in
`esp32-project-template` and then modified here by [tools/models/README.md](tools/models/README.md):
cleaned, simplified, compressed, coloured, with generated screen images.
The colours were chosen by hand. They are not official M5Stack colours.
The models are derived works of the files below.

All files are from M5Stack's `M5_Hardware` repository, https://github.com/m5stack/M5_Hardware, under the MIT licence.

| Model id | Device | Source file in `M5_Hardware` |
|---|---|---|
| `stopwatch` | M5Stack StopWatch | `Products/C152_StopWatch/Structures/StopWatch.stl` |
| `sticks3` | M5Stack StickS3 | `Products/K150_StickS3/Structures/StickS3.stl` |
| `cardputer` | M5Stack Cardputer-Adv | `Products/K132-Adv_Cardputer-Adv/Structures/Cardputer-Adv.stl` |
| `papermono` | M5Stack PaperMono | `Products/C153_PaperMono/Structures/PaperMono.stl` |
| `stackchan` | M5Stack StackChan | `Products/K151_StackChan/Structures/StackChan-ServoBody.stl` |
| `stackchan` | M5Stack StackChan | `Products/K151_StackChan/Structures/StackChan-ServoSideCover.stl` |
| `stackchan` | M5Stack StackChan | `Products/K151_StackChan/Structures/StackChan-Base.stl` |
| `stackchan` | M5Stack StackChan | `Products/K151_StackChan/Structures/StackChan-BaseCover.stl` |
| `stackchan` | M5Stack StackChan | `Products/K151_StackChan/Structures/StackChan-MainBody.stl` |
| `stackchan` | M5Stack StackChan | `Products/K151_StackChan/Structures/StackChan-LightGuideBar-A.stl` |
| `stackchan` | M5Stack StackChan | `Products/K151_StackChan/Structures/StackChan-LightGuideBar-B.stl` |
| `stackchan` | M5Stack CoreS3 (display frame only) | `Products/K128_CoreS3/Structures/CoreS3.stl` |

M5Stack's licence text, from `LICENSE` in that repository:

> MIT License
>
> Copyright (c) 2021 M5Stack
>
> Permission is hereby granted, free of charge, to any person obtaining a copy
> of this software and associated documentation files (the "Software"), to deal
> in the Software without restriction, including without limitation the rights
> to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
> copies of the Software, and to permit persons to whom the Software is
> furnished to do so, subject to the following conditions:
>
> The above copyright notice and this permission notice shall be included in all
> copies or substantial portions of the Software.
>
> THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
> IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
> FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
> AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
> LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
> OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
> SOFTWARE.

M5Stack product names (StackChan, Cardputer-Adv, StopWatch, StickS3, PaperMono, CoreS3)
belong to M5Stack. This demo is not affiliated with or endorsed by M5Stack.

## Libraries

Used by the AR site and its model tools. Each is MIT licensed. A-Frame and
Mind-AR are shipped as minified files in `public/thirdPartyPlugins/`; see their
repositories for the licence text. The others are npm packages.

- [A-Frame](https://aframe.io/) and [Mind-AR](https://github.com/hiukim/mind-ar-js): the AR scene and image tracking.
- [glTF-Transform](https://gltf-transform.dev/) by Don McCurdy: builds and writes the baked GLB files.
- [meshoptimizer](https://github.com/zeux/meshoptimizer) by Arseny Kapoulkine: compresses the GLBs. The browser decoder, `public/thirdPartyPlugins/meshopt_decoder-1.3.0.js`, is from this library.

```
Copyright (c) 2016-2026 Arseny Kapoulkine

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
