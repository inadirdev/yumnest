import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const ids = {
  'rice-1': '1563379091339-03b21ab4a4f8',
  'rice-2': '1512058564366-18510be2db19',
  'rice-3': '1645177628172-2e0e0c0c0c0c',
  'rings-1': '1639024471283-03518883512d',
  'rolls-1': '1548506923-99d1f2a16d0b',
  'rolls-2': '1606491956689-2ea866880c84',
  'burger-1': '1586190848861-99aa4a171e90',
  'burger-2': '1594212699903-ec8a3eca50f5',
  'burger-3': '1572802419224-6967c8150c0c',
  'sweet-1': '1666190092159-4c0c0c0c0c0c',
  'paratha-1': '1631452180775-0c0c0c0c0c0c',
  'paratha-2': '1567188040759-fb8a883dc6d8',
  'daal-1': '1546833998-0c0c0c0c0c0c',
  'daal-2': '1601050690117-df0568f70946',
  'wings-keep': '1567620832903-9fc6debc209f',
  'chicken-skillet': '1604908176997-125f25cc6f3d',
  'naan': '1601050690597-df0568f70950',
  'veg-burger': '1520072959219-f8914182400a',
  'gulab': '1606312619070-d48b4c652a52',
  'yogurt': '1571212515416-6c0c0c0c0c0c',
  'lassi-check': '1572490122747-3968b75cc699',
};

const folder = join(process.cwd(), 'scripts', 'photo-candidates');
await mkdir(folder, { recursive: true });
for (const [name, id] of Object.entries(ids)) {
  const response = await fetch(
    `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=320&q=50`,
  );
  console.log(response.status, name);
  if (!response.ok) continue;
  await writeFile(join(folder, `${name}.jpg`), Buffer.from(await response.arrayBuffer()));
}
