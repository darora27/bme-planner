// Light or dark, when the student has picked one. It runs before the page is drawn, so the page never flashes the other look first.
// With nothing picked the page follows the device, which is how it has always worked. The choice stays in this browser and goes nowhere else.
try { var look = localStorage.getItem('bme3d-look'); if (look === 'light' || look === 'dark') document.documentElement.dataset.theme = look; } catch (e) {}
