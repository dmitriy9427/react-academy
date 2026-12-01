import type { MDXComponents } from 'mdx/types';
import { Link } from 'react-router';
import { Callout, Cheatsheet, LevelBadge } from './Callout';
import { EventLoopViz } from './EventLoopViz';
import { Exercise } from './Exercise';
import { Lab } from './Lab';
import { Playground } from './Playground';
import { RasterViz } from './viz/shader/RasterViz';
import { ParallelViz } from './viz/shader/ParallelViz';
import { PingPongViz } from './viz/shader/PingPongViz';
import { RaymarchViz } from './viz/shader/RaymarchViz';
import { BlurKernelViz } from './viz/shader/BlurKernelViz';
import { FunctionPlot } from './viz/shader/FunctionPlot';
import { SdfViz } from './viz/shader/SdfViz';
import { NoiseViz } from './viz/shader/NoiseViz';
import { FixedStepViz } from './viz/game/FixedStepViz';
import { EcsViz } from './viz/game/EcsViz';
import { SatViz } from './viz/game/SatViz';
import { BroadPhaseViz } from './viz/game/BroadPhaseViz';
import { PathfindViz } from './viz/game/PathfindViz';
import { ProcgenViz } from './viz/game/ProcgenViz';
import { NetcodeViz } from './viz/game/NetcodeViz';
import { Predict } from './Predict';
import { Quiz } from './Quiz';
import { CacheTimeline } from './viz/CacheTimeline';
import { DebounceViz } from './viz/DebounceViz';
import { Flow } from './viz/Flow';
import { MemoryGraph } from './viz/MemoryGraph';
import { PromiseStates } from './viz/PromiseStates';
import { PrototypeChain } from './viz/PrototypeChain';
import { RenderPipeline } from './viz/RenderPipeline';
import { ScopeChain } from './viz/ScopeChain';
import { Sequence } from './viz/Sequence';
import { ThrashingViz } from './viz/ThrashingViz';
import { UrlAnatomy } from './viz/UrlAnatomy';
import { NetWaterfall } from './viz/net/NetWaterfall';
import { CorsSim } from './viz/net/CorsSim';
import { CookieJar } from './viz/net/CookieJar';
import { ScriptTimelineViz } from './viz/net/ScriptTimelineViz';
import { StorageTabsViz } from './viz/net/StorageTabsViz';
import { IEEE754Viz } from './viz/js/IEEE754Viz';
import { CoercionGrid } from './viz/js/CoercionGrid';
import { ScopePhases } from './viz/js/ScopePhases';
import { LoopEnvViz } from './viz/js/LoopEnvViz';
import { ThisResolver } from './viz/js/ThisResolver';
import { FiberTree } from './viz/FiberTree';
import { HookList } from './viz/HookList';
import { JsxCompiler } from './viz/JsxCompiler';
import { LayoutPlayground } from './viz/LayoutPlayground';
import { FlexDistributeViz } from './viz/css/FlexDistributeViz';
import { RerenderTree } from './viz/RerenderTree';
import { ReconcileViz } from './viz/react/ReconcileViz';
import { EffectTimelineViz } from './viz/react/EffectTimelineViz';
import { Specificity } from './viz/Specificity';
import { StackingViz } from './viz/StackingViz';
import { TypeSets } from './viz/TypeSets';
import { ControlModes } from './viz/app/ControlModes';
import { CompoundTree } from './viz/app/CompoundTree';
import { SlotMerge } from './viz/app/SlotMerge';
import { PortalBubbling } from './viz/app/PortalBubbling';
import { LoadWaterfall } from './viz/app/LoadWaterfall';
import { StatePlacement } from './viz/app/StatePlacement';
import { SelectorRerenders } from './viz/app/SelectorRerenders';
import { TimeTravel } from './viz/app/TimeTravel';
import { QueryCacheViz } from './viz/app/QueryCacheViz';
import { AtomGraph } from './viz/app/AtomGraph';
import { ContextRerenderViz } from './viz/app/ContextRerenderViz';
import { MobxTrackingViz } from './viz/app/MobxTrackingViz';
import { EffectorGraphViz } from './viz/app/EffectorGraphViz';
import { StateMapViz } from './viz/app/StateMapViz';
import { StateMachineViz } from './viz/app/StateMachineViz';
import { StateChartViz } from './viz/app/StateChartViz';
import { FormRenders } from './viz/app/FormRenders';
import { SchemaPlayground } from './viz/app/SchemaPlayground';
import { ActionTimeline } from './viz/app/ActionTimeline';
import { NavTimeline } from './viz/routing/NavTimeline';
import { RouteMatcher } from './viz/routing/RouteMatcher';
import { LongTaskViz } from './viz/perf/LongTaskViz';
import { FrameThreadsViz } from './viz/perf/FrameThreadsViz';
import { RenderProfiler } from './viz/perf/RenderProfiler';
import { VirtualListViz } from './viz/perf/VirtualListViz';
import { WebVitalsViz } from './viz/perf/WebVitalsViz';
import { RenderModes } from './viz/ssr/RenderModes';
import { FlightPayload } from './viz/ssr/FlightPayload';
import { NextCacheLayers } from './viz/ssr/NextCacheLayers';
import { A11yTree } from './viz/a11y/A11yTree';
import { RovingTabindex } from './viz/a11y/RovingTabindex';
import { ContrastChecker } from './viz/a11y/ContrastChecker';
import { LiveRegionViz } from './viz/a11y/LiveRegionViz';
import { TokenPlayground } from './viz/ds/TokenPlayground';
import { ExportsResolver } from './viz/ds/ExportsResolver';
import { ReleasePlan } from './viz/ds/ReleasePlan';
import { AutoWaitViz } from './viz/testing/AutoWaitViz';
import { CodeSteps } from './viz/testing/CodeSteps';
import { CoverageViz } from './viz/testing/CoverageViz';
import { EnvMatrix } from './viz/testing/EnvMatrix';
import { EventSequence } from './viz/testing/EventSequence';
import { FakeClockViz } from './viz/testing/FakeClockViz';
import { HoistViz } from './viz/testing/HoistViz';
import { MockAnatomy } from './viz/testing/MockAnatomy';
import { MockDebugger } from './viz/testing/MockDebugger';
import { MswFlow } from './viz/testing/MswFlow';
import { PixelDiff } from './viz/testing/PixelDiff';
import { PortsAdapters } from './viz/testing/PortsAdapters';
import { QueryMatrix } from './viz/testing/QueryMatrix';
import { QueryPriority } from './viz/testing/QueryPriority';
import { RefactorSafety } from './viz/testing/RefactorSafety';
import { ShrinkViz } from './viz/testing/ShrinkViz';
import { TddCycle } from './viz/testing/TddCycle';
import { TestDoubles } from './viz/testing/TestDoubles';
import { TestShapes } from './viz/testing/TestShapes';
import { EasingCurve } from './viz/anim/EasingCurve';
import { FlipViz } from './viz/anim/FlipViz';
import { SpringViz } from './viz/anim/SpringViz';
import { MotionSpringViz } from './viz/anim/MotionSpringViz';
import { PresenceViz } from './viz/anim/PresenceViz';
import { LayoutViz } from './viz/anim/LayoutViz';
import { ThrowViz } from './viz/anim/ThrowViz';
import { DragViz } from './viz/anim/DragViz';
import { VariantsViz } from './viz/anim/VariantsViz';
import { TimelineViz } from './viz/anim/TimelineViz';
import { AtViz } from './viz/anim/AtViz';
import { PixelLineViz } from './viz/canvas/PixelLineViz';
import { PipelineViz } from './viz/raster/PipelineViz';
import { LineRasterViz } from './viz/raster/LineRasterViz';
import { UvPerspectiveViz } from './viz/raster/UvPerspectiveViz';
import { ColorSpaceViz } from './viz/raster/ColorSpaceViz';
import { SvgViewBoxViz } from './viz/canvas/SvgViewBoxViz';
import { ScrollTriggerViz } from './viz/anim/ScrollTriggerViz';
import { OffsetViz } from './viz/anim/OffsetViz';
import { SvgPathViz } from './viz/anim/SvgPathViz';
import { PathEditor } from './viz/anim/PathEditor';
import { CiCanary, CiGraph, CiPrPreview, CiRuns } from './viz/ci/CiViews';
import { TerminalReplay } from './viz/term/TerminalReplay';
import { BisectViz, GitAreasViz, GitGraphViz, GitObjectsViz } from './viz/git/GitViews';
import { CmdEntrypointViz, DockerLayersViz } from './viz/docker/DockerViews';
import { ModuleGraphViz } from './viz/modgraph/ModuleGraphViz';
import { DepTreeViz } from './viz/deptree/DepTreeViz';
import { TraceWaterfallViz } from './viz/trace/TraceWaterfallViz';
import { SentryIssueViz } from './viz/sentry/SentryIssueViz';
import { BurnRateViz } from './viz/burnrate/BurnRateViz';
import { NodeLoopViz } from './viz/nodeloop/NodeLoopViz';
import { BackpressureViz } from './viz/backpressure/BackpressureViz';
import { AstViz } from './viz/ast/AstViz';
import { VectorViz } from './viz/math/VectorViz';
import { UnitCircle } from './viz/math/UnitCircle';
import { MatrixViz } from './viz/math/MatrixViz';
import { SpacesViz } from './viz/math/SpacesViz';
import { CurveViz } from './viz/math/CurveViz';
import { SceneGraphViz } from './viz/three/SceneGraphViz';
import { JsxSceneViz } from './viz/r3f/JsxSceneViz';
import { FrameLoopViz } from './viz/r3f/FrameLoopViz';
import { R3fEventsViz } from './viz/r3f/R3fEventsViz';
import { HostConfigViz } from './viz/r3f/HostConfigViz';
import { RenderCostViz } from './viz/r3f/RenderCostViz';
import { DampViz } from './viz/r3f/DampViz';
import { TextureSamplingViz } from './viz/three/TextureSamplingViz';
import { ComposerBuffersViz } from './viz/three/ComposerBuffersViz';
import { CameraOrbitViz } from './viz/three/CameraOrbitViz';
import { GltfInspectViz } from './viz/three/GltfInspectViz';
import { LightingViz } from './viz/three/LightingViz';
import { DrawCallViz } from './viz/three/DrawCallViz';
import { GlStateViz } from './viz/webgl/GlStateViz';
import { ShaderCompileViz } from './viz/webgl/ShaderCompileViz';
import { AttribLayoutViz } from './viz/webgl/AttribLayoutViz';
import { PrimitiveAssemblyViz } from './viz/webgl/PrimitiveAssemblyViz';
import { MvpViz } from './viz/webgl/MvpViz';
import { FramebufferViz } from './viz/webgl/FramebufferViz';
import { MiniThreeViz } from './viz/webgl/MiniThreeViz';
import { UniformStateViz } from './viz/webgl/UniformStateViz';
import { TextureUnitsViz } from './viz/webgl/TextureUnitsViz';
import { TexelSamplingViz } from './viz/webgl/TexelSamplingViz';
import { BlendViz } from './viz/webgl/BlendViz';
import { DepthPrecisionViz } from './viz/webgl/DepthPrecisionViz';
import { BlendOrderViz } from './viz/webgl/BlendOrderViz';
import { GpuMemoryViz } from './viz/webgl/GpuMemoryViz';
import { UniformLayoutViz } from './viz/webgl/UniformLayoutViz';

export const mdxComponents: MDXComponents = {
  Callout,
  Cheatsheet,
  Level: LevelBadge,
  EventLoopViz,
  CacheTimeline,
  DebounceViz,
  Flow,
  MemoryGraph,
  PromiseStates,
  PrototypeChain,
  RenderPipeline,
  ScopeChain,
  Sequence,
  ThrashingViz,
  UrlAnatomy,
  NetWaterfall,
  CorsSim,
  CookieJar,
  FiberTree,
  HookList,
  JsxCompiler,
  LayoutPlayground,
  FlexDistributeViz,
  RerenderTree,
  ReconcileViz,
  EffectTimelineViz,
  Specificity,
  StackingViz,
  TypeSets,
  ControlModes,
  CompoundTree,
  SlotMerge,
  PortalBubbling,
  LoadWaterfall,
  StatePlacement,
  SelectorRerenders,
  TimeTravel,
  QueryCacheViz,
  AtomGraph,
  ContextRerenderViz,
  MobxTrackingViz,
  EffectorGraphViz,
  StateMapViz,
  StateMachineViz,
  StateChartViz,
  FormRenders,
  SchemaPlayground,
  ActionTimeline,
  NavTimeline,
  RouteMatcher,
  LongTaskViz,
  FrameThreadsViz,
  ScriptTimelineViz,
  StorageTabsViz,
  IEEE754Viz,
  CoercionGrid,
  ScopePhases,
  LoopEnvViz,
  ThisResolver,
  RenderProfiler,
  VirtualListViz,
  WebVitalsViz,
  RenderModes,
  FlightPayload,
  NextCacheLayers,
  A11yTree,
  RovingTabindex,
  ContrastChecker,
  LiveRegionViz,
  TokenPlayground,
  ExportsResolver,
  ReleasePlan,
  AutoWaitViz,
  CodeSteps,
  CoverageViz,
  EnvMatrix,
  EventSequence,
  FakeClockViz,
  HoistViz,
  MockAnatomy,
  MockDebugger,
  MswFlow,
  PixelDiff,
  PortsAdapters,
  QueryMatrix,
  QueryPriority,
  RefactorSafety,
  ShrinkViz,
  TddCycle,
  TestDoubles,
  TestShapes,
  EasingCurve,
  FlipViz,
  SpringViz,
  MotionSpringViz,
  PresenceViz,
  LayoutViz,
  ThrowViz,
  DragViz,
  VariantsViz,
  TimelineViz,
  AtViz,
  PixelLineViz,
  PipelineViz,
  LineRasterViz,
  UvPerspectiveViz,
  ColorSpaceViz,
  SvgViewBoxViz,
  ScrollTriggerViz,
  OffsetViz,
  SvgPathViz,
  PathEditor,
  CiRuns,
  CiGraph,
  TerminalReplay,
  GitGraphViz,
  DockerLayersViz,
  ModuleGraphViz,
  DepTreeViz,
  TraceWaterfallViz,
  SentryIssueViz,
  BurnRateViz,
  NodeLoopViz,
  BackpressureViz,
  AstViz,
  CmdEntrypointViz,
  BisectViz,
  GitAreasViz,
  GitObjectsViz,
  CiPrPreview,
  CiCanary,
  VectorViz,
  UnitCircle,
  MatrixViz,
  SpacesViz,
  CurveViz,
  SceneGraphViz,
  JsxSceneViz,
  FrameLoopViz,
  R3fEventsViz,
  HostConfigViz,
  RenderCostViz,
  DampViz,
  TextureSamplingViz,
  ComposerBuffersViz,
  CameraOrbitViz,
  GltfInspectViz,
  LightingViz,
  DrawCallViz,
  GlStateViz,
  ShaderCompileViz,
  AttribLayoutViz,
  PrimitiveAssemblyViz,
  MvpViz,
  FramebufferViz,
  MiniThreeViz,
  UniformStateViz,
  TextureUnitsViz,
  TexelSamplingViz,
  BlendViz,
  DepthPrecisionViz,
  BlendOrderViz,
  GpuMemoryViz,
  UniformLayoutViz,
  Exercise,
  Lab,
  Playground,
  RasterViz,
  ParallelViz,
  PingPongViz,
  RaymarchViz,
  BlurKernelViz,
  FunctionPlot,
  SdfViz,
  NoiseViz,
  FixedStepViz,
  EcsViz,
  SatViz,
  BroadPhaseViz,
  PathfindViz,
  ProcgenViz,
  NetcodeViz,
  Predict,
  Quiz,
  a: ({ href = '', children, ...rest }) =>
    href.startsWith('/') ? (
      <Link to={href}>{children}</Link>
    ) : (
      <a href={href} target={href.startsWith('#') ? undefined : '_blank'} rel="noreferrer" {...rest}>
        {children}
      </a>
    ),
  table: (props) => (
    <div className="table-wrap">
      <table {...props} />
    </div>
  ),
};
