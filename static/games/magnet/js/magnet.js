/*******************************************************************************
*                                   IMPORTANT
* This script is not in the public domain. It is distributed with the GNU
* General Public License which lets you do pretty much anything you want with it
* but there are some restrictions -the most important of which is the fact that
* this script comes with ABSOLUTELY NO WARRANTY. Please read ./LICENSE for more
* information. Other than that, please feel free to modify the following in any
* way you please. If you think that you've improved it, let me know by creating
* a pull request on my GitHub, egefeyzioglu.
*
* Also, this script was created for Lock Bypass Village in DEFCON 28 SAFE MODE.
* Drop by our village the next time if you are interested in stuff like this, we
* have many more demos along these lines. Check us out at bypasvillage.org for
* more information.
*
* NB: Lock Bypass Village is allowed to distribute this product under a
*     different license than described in ./LICENSE ; granted the terms about
*     absolutely no warranty, and the terms about distributing the work under
*     the same license stay in the license they choose to distribute this work
*     under. IF YOU RECEIVED THIS WORK THROUGH THEM, THEIR LICENSE APPLIES.
*
*                                                               -Ege Feyzioglu
*
*******************************************************************************/

import { GLTFLoader } from './GLTFLoader.js';

import * as THREE from './three.module.js';

// Adapted for the static Village site. Both original levels use the same
// simulation, but the second sensor also trips above its upper threshold.
const level = new URLSearchParams(location.search).get('lvl') === '2' ? 2 : 1;
document.getElementById('level').textContent = level;
const slider = document.getElementById('door-closedness');
const openDoor = document.getElementById('open-door');
const closeDoor = document.getElementById('close-door');

//Magnetic permeability of free space, unit is Newtons per square Ampere (base SI)
const mu_0 = 1.2566370614E-6;

//Used by bField(), returns the magnetic field induced by the magnetic dipole m: Vector, at a displacement r: Vector away from the moment
function bFieldFromMomentAndR(r, m){
  //3 * unit(r) * (m dot unit(r) - m) / r^3
  return (r.unit().multiply(3).multiply(m.dot(r.unit())).subtract(m)).divide(Math.pow(r.length(), 3)).multiply(mu_0/4*Math.PI);
}

//Returns the magnetic field at coords: Vector, given the dipoles: Object[] (dipoles defined below)
function bField(dipoles, coords){
  var total = new Vector(0,0,0);
  for (var i = 0; i < dipoles.length; i++) {
    total = total.add(bFieldFromMomentAndR(coords.subtract(dipoles[i].coords), dipoles[i].m));
  }
  return total;
}

var planeY = 5.55; //This is the y-value which defines the plane the stick is moving on. The sensor and the door magnet is also defined relative to this

//dipoles[0] is the door magnet, dipoles[1] is the stick magnet
var dipoles = [
  {
    m: new Vector(0, 0.006, 0),
    coords: new Vector(-1.65,planeY - 0.05,0.04)
  }, {
    m: new Vector(0, 0.006, 0),
    coords: new Vector(-1.3, planeY, 0.5)
  }
];

//Stores information about the sensor in the door frame
var sensor = {
  location: new Vector(-1.65,planeY + 0.05,0.04),
  bField: new Vector(0),
  thresholdLow: 10E-6,
  thresholdHigh: level === 2 ? 30E-6 : Infinity,
};

let doorOpenAngle = 0;
const viewDiv = document.getElementById('view');
const scene = new THREE.Scene();

function setDoorOpen() {
  const alpha = Math.log(Math.log(slider.valueAsNumber));
  dipoles[0].coords = new Vector(-0.95 - 0.7*Math.sin(alpha), planeY - 0.05,0.04 - 0.7*Math.cos(alpha));
  doorOpenAngle = Math.PI/2 - alpha;
  updateInfo();
  render();
  openDoor.style.display = slider.value === slider.min ? 'none' : 'inline';
  closeDoor.style.display = slider.value === slider.min ? 'inline' : 'none';
}

function updateInfo() {
  const field = bField(dipoles, sensor.location).y;
  const ok = field > sensor.thresholdLow && field < sensor.thresholdHigh;
  document.getElementById('By').textContent = (field * 1E6).toFixed(2) + ' µT';
  document.getElementById('threshold').textContent = level === 2 ? '10 – 30 µT' : '10 µT';
  document.getElementById('state').textContent = ok ? 'OK' : 'Alarm';
}

function render() {
  scene.traverse(function(child) {
    if(child.isSkinnedMesh){
      child.skeleton.bones[1].rotation.y = doorOpenAngle;
    }
    if(child.name == "Cube"){
      child.position.x = dipoles[1].coords.x;
      child.position.y = dipoles[1].coords.y;
      child.position.z = dipoles[1].coords.z;
    }
  });
  renderer.render(scene, camera);
}


scene.background = new THREE.Color(0xffffff);
const camera = new THREE.PerspectiveCamera(45, viewDiv.offsetWidth / viewDiv.offsetHeight, 0.1, 100);
const renderer = new THREE.WebGLRenderer({antialias: true});
renderer.setSize(viewDiv.offsetWidth, viewDiv.offsetHeight);
viewDiv.appendChild(renderer.domElement);
camera.position.set(-3.5, 5.8, 2);
camera.rotation.y = -Math.PI / 4;

const keyLight = new THREE.DirectionalLight(0xffffff, 1);
keyLight.position.set(10 * camera.position.x, 1, 10 * camera.position.z);
scene.add(keyLight);

const loader = new GLTFLoader();
for (const model of ['glb/Door_1.1.glb', 'glb/stick-scaled.glb']) {
  loader.load(model, obj => {
    scene.add(obj.scene);
    render();
  });
}

window.addEventListener('keydown', e => {
    switch(e.code){
      case "KeyW":
        if(dipoles[1].coords.x < 0.89) //Restrict movement to the door area
          dipoles[1].coords.x += 0.01;
        break;
      case "KeyA":
        dipoles[1].coords.z -= 0.01;
        break;
      case "KeyS":
        if(dipoles[1].coords.x > -1.78) //Restrict movement to the door area
        dipoles[1].coords.x -= 0.01;
        break;
      case "KeyD":
        dipoles[1].coords.z += 0.01;
        break;
      default: return;
    }
    updateInfo();
    render();
});

window.addEventListener('resize', () => {
  camera.aspect = viewDiv.offsetWidth / viewDiv.offsetHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(viewDiv.offsetWidth, viewDiv.offsetHeight);
  render();
});

let motion;
function moveDoor(event, target) {
  event.preventDefault();
  cancelAnimationFrame(motion);
  const from = slider.valueAsNumber;
  const start = performance.now();
  function tick(now) {
    const progress = Math.min(1, Math.max(0, (now - start) / 1200));
    slider.valueAsNumber = from + (target - from) * progress;
    setDoorOpen();
    if (progress < 1) motion = requestAnimationFrame(tick);
  }
  motion = requestAnimationFrame(tick);
}
slider.addEventListener('input', () => {
  cancelAnimationFrame(motion);
  setDoorOpen();
});
openDoor.addEventListener('click', event => moveDoor(event, Number(slider.min)));
closeDoor.addEventListener('click', event => moveDoor(event, Number(slider.max)));
setDoorOpen();
