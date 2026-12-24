# ericarmijos.github.io/portfolio

My portfolio: [**ericarmijos.github.io/portfolio**](https://ericarmijos.github.io/portfolio/)

![The opening screen: a portrait made of 16,000 points](assets/share.png)

One field of 16,000 points, drawn with WebGL, takes a new shape for each project as you scroll. The shapes come from the work itself:

- **RiskWatch:** the real map of 4,309 risks from annual reports
- **Factory forecast:** 1,197 real records, one team on one day, target against result
- **CarLog:** one outline for each of the app's 17 screens
- **Operating system:** five programs taking turns on one processor

Plain HTML, CSS and JavaScript. No framework, no build step, no tracking. It respects reduced-motion settings and falls back to a simpler drawing on computers without WebGL.

## Files

| File | What it holds |
|---|---|
| `index.html` | All the content |
| `main.js` | The shapes, the shaders and the scroll |
| `style.css` | Layout and type |
| `assets/shapes.bin` | The portrait, the risk map and the factory data as points |

## Run it

```bash
python3 -m http.server
```

Fonts: Anybody and Hanken Grotesk (OFL). Factory data: Productivity Prediction of Garment Employees, UCI Machine Learning Repository.
