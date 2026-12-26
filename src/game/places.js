// Places worth finding. Each tells a little about the real one in Kathmandu. Sources are listed in docs/places.md
import * as THREE from 'three/webgpu';
import { attribute, vec3, cos, sin, time, positionGeometry, varying } from 'three/tsl';
import { DURBAR, HILL, ASON, INDRA } from './env.js';
const D = (x, z) => [DURBAR.x + x, DURBAR.z + z], T = HILL.top;
export const PLACES = [
  { id: 'chaitya', at: [5.5, -9], r: 2.6, up: 3.7, name: 'Chaitya', np: 'चैत्य', text: 'A small Buddhist stupa. Visitors walk around it clockwise.' },
  { id: 'dabali', at: D(0, 0), r: 4.7, up: 2.6, name: 'Dabali', np: 'डबली', text: 'An open stage for masked dances. In the real city Majipa Lakhey still dances at Indra Jatra. The story says he promised a king to protect the children.' },
  { id: 'kastha', at: D(-12.5, 10.5), r: 5.6, up: 12.8, name: 'Kasthamandap', np: 'काष्ठमण्डप', text: 'A wooden hall from around the 12th century. Legend says it was built from a single tree. Kathmandu takes its name from it.' },
  { id: 'gaddi', at: D(-6.5, -13), r: 4.5, up: 7.5, name: 'Gaddi Baithak', np: 'गद्दी बैठक', text: 'The white palace hall. It was built in 1908 in a European style, which is why it looks so different from its neighbours.' },
  { id: 'column', at: D(-5.5, -7.5), r: 2.4, up: 8.6, name: "King Pratap Malla's column", np: 'प्रताप मल्लको स्तम्भ', text: 'King Pratap Malla added shrines and temples to the square in the 1600s. He sits on top of his own column, hands joined in prayer.' },
  { id: 'bigbell', at: D(-16.5, -8.5), r: 3.6, up: 7, name: 'The Great Bell', np: 'ठूलो घण्ट', text: 'Put up by King Rana Bahadur Shah in 1797. Its sound is said to drive evil spirits away.' },
  { id: 'bhairav', at: D(6.5, -15.8), r: 2.8, up: 7, name: 'Kal Bhairav', np: 'काल भैरव', text: 'A fierce form of Shiva. Legend says the stone was found in a rice field, and King Pratap Malla had it placed here.' },
  { id: 'hiti', at: D(13, -14.5), r: 3, up: 3.6, name: 'Hiti, the stone spouts', np: 'ढुङ्गे धारा', text: 'Carved spouts fed by underground water. People in the valley have built them for around 1,500 years.' },
  { id: 'basantapur', at: D(9, -1), r: 3, up: 5, name: 'Basantapur Tower', np: 'वसन्तपुर दरबार', text: 'Built by King Prithvi Narayan Shah to mark the unification of Nepal. The 2015 earthquake brought down its top floors, and they were built again.' },
  { id: 'hanuman', at: D(9, 5.5), r: 2.2, up: 4.4, name: 'Hanuman', np: 'हनुमान', text: 'He guards the palace gate. The whole palace, Hanuman Dhoka, is named after him.' },
  { id: 'shivaparvati', at: D(9.6, 13.5), r: 3, up: 5, name: 'Shiva Parvati temple', np: 'शिव पार्वती मन्दिर', text: 'Look up. Shiva and Parvati lean out of the window and watch the square.' },
  { id: 'kumari', at: D(3, 11.8), r: 2.8, up: 5, name: 'Kumari Ghar', np: 'कुमारी घर', text: 'Home of the Kumari, a young girl honoured as a living goddess. King Jaya Prakash Malla had the house built in 1757.' },
  { id: 'maruganesh', at: [71.6, -31], r: 2.6, up: 4.2, name: 'Maru Ganesh', np: 'मरु गणेश', text: 'Also called Ashok Binayak. A very small golden shrine with no pinnacle on its roof. The story says ashok trees grew so close that nobody could put one on.' },
  { id: 'vajra', at: [HILL.x, -.4], r: 2.4, up: T + 3.4, name: 'The Great Thunderbolt', np: 'वज्र', text: 'A vajra, the thunderbolt that stands for wisdom nothing can break. It waits at the head of the long eastern stairs, which King Pratap Malla had built in the 1600s.' },
  { id: 'swayambhu', at: [HILL.x, 7.4], r: 2.8, up: T + 5.6, name: 'Swayambhu', np: 'स्वयम्भू', text: 'The story says this valley was a lake with a shining lotus on it. Manjushri cut the hills open, the water ran out, and the lotus became this stupa. Its eyes look in all four directions.' },
  { id: 'himal', at: [HILL.x - 11, -2.4], r: 2.6, up: T + 2.2, name: 'The Himalaya', np: 'हिमाल', text: 'Look north, over the roofs. From left to right the great snows are Ganesh Himal, Langtang Lirung and Dorje Lakpa. Clear winter mornings show them best.' },
  { id: 'annapurna', at: [ASON.x + 5, ASON.z - 5.8], r: 2.6, up: 5.2, name: 'Annapurna of Ason', np: 'अन्नपूर्णा', text: 'She is the goddess of plentiful grain, and she looks after this market. Inside she is shown as a full grain measure. Six streets meet in front of her temple.' },
  { id: 'nyalon', at: [ASON.x - 3.5, ASON.z + 3.4], r: 2.2, up: 2.4, name: 'The stone fish', np: 'असन', text: 'The story says a fish fell from the sky and landed here. This stone marks the spot, and the founding of Ason is told from it.' },
  { id: 'akash', at: [INDRA.x - 9, INDRA.z - 1.2], r: 2.8, up: 5.4, name: 'Akash Bhairav', np: 'आकाश भैरव', text: 'The god of the sky. His great blue mask is kept upstairs, with shops underneath. Once a year, at Indra Jatra, it is brought out for everyone to see.' },
  { id: 'pote', at: [INDRA.x + 15.6, INDRA.z - 2.8], r: 2.6, up: 3.4, name: 'Raki Bazaar', np: 'राकी बजार', text: 'Glass beads, string after string. The families who sell them are believed to have come from Iraq hundreds of years ago.' }];
export class Markers { // a slow golden diamond over each place not found yet
  constructor(scene) {
    const o = new THREE.OctahedronGeometry(.2), g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', o.attributes.position); g.setAttribute('normal', o.attributes.normal); this.a = new THREE.InstancedBufferAttribute(new Float32Array(PLACES.length * 4), 4); g.setAttribute('iP', this.a); g.instanceCount = PLACES.length;
    const m = new THREE.MeshBasicNodeMaterial(), A = attribute('iP', 'vec4'), t = time.mul(1.3).add(A.x), p = positionGeometry.mul(vec3(1, 1.7, 1)).mul(A.w); m.positionNode = vec3(p.x.mul(cos(t)).add(p.z.mul(sin(t))), p.y.add(sin(t.mul(1.4)).mul(.12)), p.z.mul(cos(t)).sub(p.x.mul(sin(t)))).add(A.xyz); m.colorNode = vec3(1, .68, .12).mul(varying(attribute('normal', 'vec3').y).mul(.35).add(.95)); this.o = new THREE.Mesh(g, m); this.o.frustumCulled = false; this.o.visible = false; scene.add(this.o);
  }
  draw(found) { PLACES.forEach((q, i) => this.a.setXYZW(i, q.at[0], q.up, q.at[1], found.includes(q.id) ? 0 : 1)); this.a.needsUpdate = true; }
}
