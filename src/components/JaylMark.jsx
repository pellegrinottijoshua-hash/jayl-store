import { motion } from 'framer-motion'

/**
 * JaylMark — il logo V2 (il segno a "J", senza scritta).
 *
 * Un solo path, colorato con `currentColor`: la stessa sorgente fa la
 * versione panna sul nero, nera sulla panna, oro in hover, bianca sulle foto —
 * le varianti in ~/Desktop/Jayl brand/loghi/V2 differiscono solo nel fill.
 * viewBox ritagliato sul segno (l'originale e' 1024×1024 con ~50% di vuoto
 * attorno), cosi' `size` e' la dimensione reale del logo.
 *
 * Motion (solo la barra JAYL lo usa):
 * - `draw`: il contorno si traccia (~0,9 s), poi il segno si riempie e il
 *   tratto sparisce; `onDrawn` alla fine.
 * - `trace`: un numero; ogni volta che cambia (>0) un ripasso oro corre sul
 *   contorno e si spegne.
 * Senza i due, l'SVG e' identico a prima.
 */
const MARK_D = 'M 459.56 397.06 C 393.06 415.83 343.76 481.14 343.94 550.24 C 343.89 554.26 343.99 558.29 344.23 562.31 C 342.4 566.31 354.22 573.61 348.28 571.01 C 346.64 570.2 345.36 568.71 344.79 566.97 C 344.65 566.57 344.56 566.16 344.5 565.75 C 345.57 563.05 353.71 574.32 347.39 571.07 C 343.53 570.22 339.71 569.19 335.94 567.99 C 328.41 565.58 321.1 562.48 314.14 558.73 C 286.76 544.1 265.13 519.14 254.53 489.96 C 249.18 475.4 246.51 459.87 246.68 444.36 C 246.72 440.71 246.92 437.07 247.27 433.43 C 247.45 431.62 247.66 429.81 247.91 428 C 248.41 426.39 248.06 423.5 249.17 422.67 C 250.71 415.96 252.89 409.45 255.67 403.17 C 260.58 391.78 267.84 381.74 276 372.5 C 284.29 363.68 294.43 356.93 303.67 349.17 C 322.52 333.95 341.63 319.15 360.56 304.06 C 379.87 288.5 399.85 272.84 423.89 265.39 C 452.23 255.62 483.16 252.3 512.61 258.89 C 537.61 264.05 560.61 276.92 579 294.5 C 596.76 310.73 614.6 326.88 632.11 343.39 C 641.25 351.23 649.74 359.79 659 367.5 C 663.19 371.66 667.19 376.03 672 379.5 C 676.4 383.78 680.46 388.44 685.44 392.06 C 693.8 400.76 703.37 408.1 712 416.5 C 720.62 424.9 729.84 432.64 738.5 441 C 757.12 458.33 770.39 481.6 774.78 506.72 C 779.86 534.96 774.48 565.01 758.39 588.89 C 751.76 598.93 744.62 609.07 735.11 616.61 C 726.64 625.18 717.24 632.72 708.5 641 C 690.33 656.81 672.58 673.09 654.5 689 C 635.99 704.46 618.95 721.66 599.5 736 C 577.93 751.11 552.86 761.6 526.72 765.22 C 497.26 770.54 466.74 766.25 438.5 757 C 415.25 748.3 392.38 736.63 375 718.5 C 356.05 700.28 344.44 674.94 342.78 648.72 C 341.62 633.9 344.89 619.08 349.61 605.11 C 351.95 599.34 354.74 593.72 357.78 588.28 C 359.99 584.32 361.87 580.99 365.21 577.5 C 375.13 566.05 387.15 556.41 400.49 549.2 C 407.15 545.59 414.15 542.59 421.35 540.24 C 424.88 539.08 428.47 538.08 432.09 537.25 C 433.97 536.81 435.86 536.42 437.76 536.07 C 438.64 535.91 439.52 535.76 440.4 535.62 C 445.88 533.4 435.89 544.92 436.27 541.17 C 436.54 539.39 437.54 537.73 439 536.66 C 439.75 536.1 440.61 535.69 441.52 535.47 C 445.79 534.43 434.9 539.86 436.07 543.3 C 435.92 545.27 435.85 547.25 435.86 549.24 C 435.88 563.68 440.03 578.09 447.69 590.33 C 462.81 615.13 492.63 629.8 521.5 626.65 C 535.88 625.25 549.82 619.75 561.28 610.95 C 570.77 603.43 579.13 594.66 588.5 587 C 597.45 578.97 606.59 571.14 615 562.5 C 623.68 552.37 629.2 539.42 629.5 526 C 628.61 512.83 623.48 499.83 614.17 490.33 C 610.89 485.28 605.57 482.28 601.5 478 C 597.42 473.36 592.12 470.09 588 465.5 C 570.08 449.43 552.91 432.54 534.67 416.83 C 525.87 408.1 515.99 399.85 503.67 396.83 C 489.31 392.44 473.87 392.65 459.56 397.06 Z'

// Tratto in unita' del viewBox (546 di lato): ~0,8 px con il logo a 30 px.
const STROKE = 14
const EASE_IN_OUT = [0.65, 0, 0.35, 1]

export default function JaylMark({ size = 28, className = '', title = 'JAYL', style, draw = false, onDrawn, trace = 0 }) {
  return (
    <svg
      viewBox="240 246 546 531"
      width={size}
      height={size}
      fill="currentColor"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={title}
      className={className}
      style={style}
    >
      {draw ? (
        <motion.path
          d={MARK_D}
          stroke="currentColor"
          strokeWidth={STROKE}
          strokeLinejoin="round"
          initial={{ pathLength: 0, fillOpacity: 0, strokeOpacity: 1 }}
          animate={{ pathLength: 1, fillOpacity: 1, strokeOpacity: 0 }}
          transition={{
            pathLength:    { duration: 0.9, ease: EASE_IN_OUT },
            fillOpacity:   { delay: 0.75, duration: 0.35 },
            strokeOpacity: { delay: 1.0, duration: 0.3 },
          }}
          onAnimationComplete={onDrawn}
        />
      ) : (
        <path d={MARK_D} />
      )}
      {trace > 0 && (
        <motion.path
          key={trace}
          d={MARK_D}
          fill="none"
          // L'oro nello style, non nell'attributo stroke: Firefox non legge
          // var() negli attributi SVG e il ripasso restava invisibile.
          style={{ stroke: 'var(--jayl-gold)' }}
          strokeWidth={STROKE}
          strokeLinejoin="round"
          initial={{ pathLength: 0, opacity: 1 }}
          animate={{ pathLength: 1, opacity: 0 }}
          transition={{ pathLength: { duration: 0.6, ease: EASE_IN_OUT }, opacity: { delay: 0.5, duration: 0.3 } }}
        />
      )}
    </svg>
  )
}
