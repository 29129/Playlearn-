export const demo = {
 title: 'Reserva natural',
 mission: 'Conecta un vivero, un humedal y un refugio para restaurar la reserva.',
 lesson: 'Las poblaciones dependen de los recursos y de las relaciones entre especies.',
 theme: 'forest',
 turns: 6,
 metrics: [
  { name: 'Vegetación', initial: 30, target: 65, direction: 'min' },
  { name: 'Herbívoros', initial: 25, target: 45, direction: 'min' },
  { name: 'Agua', initial: 60, target: 30, direction: 'min' }
 ],
 actions: [
  {
   name: 'Reforestar',
   description: 'Planta árboles en la reserva.',
   explanation: 'Las plantas producen alimento y ofrecen refugio, pero necesitan agua.',
   effects: [18, 4, -8]
  },
  {
   name: 'Restaurar humedal',
   description: 'Recupera un depósito natural de agua.',
   explanation: 'Los humedales almacenan agua y sostienen la biodiversidad.',
   effects: [4, 2, 20]
  },
  {
   name: 'Reintroducir herbívoros',
   description: 'Libera nuevos animales en el bosque.',
   explanation: 'Una población de herbívoros mayor consume más vegetación.',
   effects: [-10, 18, -6]
  },
  {
   name: 'Proteger hábitat',
   description: 'Reduce las perturbaciones.',
   explanation: 'La protección del hábitat favorece la recuperación de las poblaciones.',
   effects: [9, 8, 0]
  }
 ],
 route: [
  {
   station: 0,
   instruction: 'Establece un vivero para recuperar la cubierta vegetal.',
   result: 'Vivero establecido'
  },
  {
   station: 1,
   instruction: 'Restaura el humedal para abastecer a las plantas y los animales.',
   result: 'Humedal conectado'
  },
  {
   station: 3,
   instruction: 'Protege el corredor que conecta el bosque con el agua.',
   result: 'Corredor protegido'
  }
 ]
};
