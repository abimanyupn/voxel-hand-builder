// Setiap challenge berisi daftar posisi grid (dalam satuan GRID_SIZE, relatif ke origin 0,0,0)
export const CHALLENGES = [
  {
    name: "Menara kecil",
    targets: [
      [0, 0, 0],
      [0, 0.6, 0],
      [0, 1.2, 0],
    ],
  },
  {
    name: "Piramida mini",
    targets: [
      [-0.6, 0, 0],
      [0, 0, 0],
      [0.6, 0, 0],
      [0, 0.6, 0],
    ],
  },
  {
    name: "Kotak ajaib",
    targets: [
      [-0.6, 0, 0],
      [0.6, 0, 0],
      [-0.6, 0.6, 0],
      [0.6, 0.6, 0],
    ],
  },
];