/**
 * Three.js 3D preview – renders the terrain mesh returned by /api/preview.
 */
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

export class Preview3D {
    constructor(canvasEl) {
        this.canvas = canvasEl;
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x0d1117);

        const w = canvasEl.clientWidth || 800;
        const h = canvasEl.clientHeight || 420;

        this.camera = new THREE.PerspectiveCamera(50, w / h, 0.01, 5000);
        this.camera.position.set(0, 60, 80);

        this.renderer = new THREE.WebGLRenderer({ canvas: canvasEl, antialias: true });
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.setSize(w, h, false);

        this.controls = new OrbitControls(this.camera, canvasEl);
        this.controls.enableDamping = true;

        // Lighting
        this.scene.add(new THREE.AmbientLight(0xffffff, 0.5));
        const dir = new THREE.DirectionalLight(0xffffff, 1.0);
        dir.position.set(40, 80, 60);
        this.scene.add(dir);
        const dir2 = new THREE.DirectionalLight(0x4f8ff7, 0.4);
        dir2.position.set(-30, 40, -30);
        this.scene.add(dir2);

        this.meshObj = null;
        this._animate();

        window.addEventListener("resize", () => this._onResize());
    }

    /** Load mesh data from API response { vertices, indices } */
    loadMesh(data) {
        if (this.meshObj) { this.scene.remove(this.meshObj); this.meshObj.geometry.dispose(); }

        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.Float32BufferAttribute(data.vertices, 3));
        geo.setIndex(data.indices);
        geo.computeVertexNormals();

        const mat = new THREE.MeshStandardMaterial({
            color: 0x00d4aa,
            metalness: 0.15,
            roughness: 0.65,
            flatShading: false,
            side: THREE.DoubleSide,
        });

        this.meshObj = new THREE.Mesh(geo, mat);
        this.scene.add(this.meshObj);

        // Auto-frame
        const box = new THREE.Box3().setFromObject(this.meshObj);
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3()).length();
        this.controls.target.copy(center);
        this.camera.position.copy(center).add(new THREE.Vector3(size * 0.6, size * 0.7, size * 0.8));
        this.controls.update();
    }

    _animate() {
        requestAnimationFrame(() => this._animate());
        this.controls.update();
        this.renderer.render(this.scene, this.camera);
    }

    _onResize() {
        const w = this.canvas.clientWidth;
        const h = this.canvas.clientHeight;
        if (!w || !h) return;
        this.camera.aspect = w / h;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(w, h, false);
    }
}
