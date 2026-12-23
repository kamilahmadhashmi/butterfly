import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useMemo, useRef, useEffect, Component, ReactNode } from "react";
import * as THREE from "three";
import { wingData } from "./Wings";
type Props = { ready: (on: boolean) => void; fail: () => void };
function Swarm({ ready, fail }: Props) {
  const data = useMemo(wingData, []),
    obj = useRef<THREE.Points>(null),
    material = useRef<THREE.ShaderMaterial>(null),
    started = useRef(false);
  const { gl, size } = useThree();
  useEffect(() => {
    const el = gl.domElement;
    el.addEventListener("webglcontextlost", fail);
    return () => el.removeEventListener("webglcontextlost", fail);
  }, [gl, fail]);
  const props = useMemo(
    () => ({ time: { value: 0 }, resolution: { value: 1 } }),
    [],
  );
  useFrame(({ clock, pointer }) => {
    const uniforms = material.current!.uniforms;
    uniforms.time.value = clock.elapsedTime;
    uniforms.resolution.value = (size.width / 720) * gl.getPixelRatio();
    obj.current!.rotation.y +=
      (pointer.x * 0.12 - obj.current!.rotation.y) * 0.04;
    obj.current!.rotation.x +=
      (pointer.y * 0.12 - obj.current!.rotation.x) * 0.04;
    if (!started.current && clock.elapsedTime > 0.08) {
      started.current = true;
      ready(true);
    }
  });
  return (
    <points ref={obj}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          args={[new Float32Array(data.coords), 3]}
        />
        <bufferAttribute
          attach="attributes-tint"
          args={[new Float32Array(data.colors), 3]}
        />
        <bufferAttribute
          attach="attributes-weight"
          args={[new Float32Array(data.sizes), 1]}
        />
      </bufferGeometry>
      <shaderMaterial
        ref={material}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        uniforms={props}
        vertexShader={`attribute vec3 tint; attribute float weight; varying vec3 col; uniform float time; uniform float resolution;
 void main(){
   vec3 p = position;
   float spread = smoothstep(0., 1., time * 1.3 - abs(p.x) * .0007);
   float angle = .23 + .19 * sin(time * 1.85 + p.y * .004);
   p.z += abs(p.x) * sin(angle);
   p.x *= cos(angle) * mix(.94, 1., spread);
   p.y += 3.5 * sin(time * 1.2 + p.x * .004);
   gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
   gl_PointSize = max(1., weight * resolution * 1.22);
   col = tint * (1.32 + .2 * sin(time * 1.8 + position.x * .02 + position.y * .03));
 }`}
        fragmentShader={`varying vec3 col;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(col,1.-smoothstep(.08,.5,d));}`}
      />
    </points>
  );
}
class Boundary extends Component<{ children: ReactNode; fail: () => void }> {
  state = { bad: false };
  static getDerivedStateFromError() {
    return { bad: true };
  }
  componentDidCatch() {
    this.props.fail();
  }
  render() {
    return this.state.bad ? null : this.props.children;
  }
}
export default function Flight(p: Props) {
  return (
    <Boundary fail={p.fail}>
      <Canvas
        resize={{ offsetSize: true }}
        dpr={[1, 1.5]}
        camera={{ position: [0, 0, 1000], fov: 26.6, far: 2000 }}
        gl={{ alpha: true, antialias: false, premultipliedAlpha: false }}
      >
        <Swarm {...p} />
      </Canvas>
    </Boundary>
  );
}
