// Math.hypot est lent, et les bots s'en servent des millions de fois. À importer avant les fichiers du jeu : même calcul, trois fois plus vite.
const exact = Math.hypot;
Math.hypot = function (a, b) { return arguments.length === 2 ? Math.sqrt(a * a + b * b) : exact.apply(Math, arguments); };
