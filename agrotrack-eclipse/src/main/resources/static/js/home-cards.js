// Efecto de inclinación 3D suave para las tarjetas de misión / visión
document.addEventListener('DOMContentLoaded', () => {
  const cards = document.querySelectorAll('.tilt-card');

  cards.forEach(card => {
    const strength = 4;   // grados máximos de inclinación
    const lift = 3;       // leve "levantada" de la tarjeta

    function handleMove(e) {
      const rect = card.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      const midX = rect.width / 2;
      const midY = rect.height / 2;

      const tiltY = ((x - midX) / midX) * -strength; // gira a los lados
      const tiltX = ((y - midY) / midY) * strength;  // gira arriba/abajo

      card.classList.add('is-tilting');
      card.style.setProperty('--tiltX', `${tiltX}deg`);
      card.style.setProperty('--tiltY', `${tiltY}deg`);
      card.style.transformOrigin = 'center center';
      card.style.transform =
        `translateY(-${lift}px) rotateX(${tiltX}deg) rotateY(${tiltY}deg)`;
    }

    function reset() {
      card.classList.remove('is-tilting');
      card.style.removeProperty('--tiltX');
      card.style.removeProperty('--tiltY');
      card.style.transform = '';
    }

    card.addEventListener('mousemove', handleMove);
    card.addEventListener('mouseleave', reset);
  });
});
