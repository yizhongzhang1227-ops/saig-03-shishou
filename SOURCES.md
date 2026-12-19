# 时守 3.0 浏览器版 · AI 使用与引用

1. [MediaPipe Pose Landmarker · Google AI Edge](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker/web_js)。运行时为 @mediapipe/tasks-vision 0.10.22-rc.20250304，从 [npm 发行包](https://registry.npmjs.org/@mediapipe/tasks-vision/-/tasks-vision-0.10.22-rc.20250304.tgz) 取原版浏览器模块与两种 WASM 分发文件。Apache 2.0，Google LLC，见 vendor/package.json 和 LICENSE。以 IMAGE 模式逐图运行，CPU 推理。
2. [BlazePose: On-device Real-time Body Pose tracking](https://arxiv.org/abs/2006.10204)，Bazarevsky 等，2020。说明姿态检测和身体关键点的技术来源。论文指标不代表本产品的事件准确率。
3. [Google BlazePose GHUM 3D 模型卡](https://huggingface.co/litert-community/MediaPipe-PoseLandmarker-Lite/resolve/main/Model%20Card%20BlazePose%20GHUM%203D.pdf)，2021-04-16，第 2 页 Apache License 2.0，第 3 页说明不应用于事关生命的决策。核对的卡片 SHA-256 为 e982460cedece5ad9a46aa8f13523328e9ab95d7d5b2b8c99b33f13f6a79ca86。
4. [Google 原始权重](https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task) 与 [LiteRT Community 文件记录](https://huggingface.co/litert-community/MediaPipe-PoseLandmarker-Lite)。MediaPipe Pose Landmarker Lite / BlazePose GHUM Lite，float16/1，5,777,746 字节。检测网络定位人体，轻量关键点网络输出 33 点。只使用肩、肘、腕、髋、膝、踝等身体关节，舍弃面部点。二进制原样附带，完整 SHA-256 见 assets.json。

# 时守 3.0 · 补充复核模型

[11] Google MediaPipe Object Detector / EfficientDet-Lite0，float16/1，320×320，COCO 人体候选。Google LLC · Apache 2.0。[原始权重](https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite0/float16/1/efficientdet_lite0.tflite) 与 [模型卡](https://huggingface.co/litert-community/MediaPipe-ObjectDetector-EfficientDet-Lite0)，SHA-256 4b59100025bea1235a84c1038879a6cccc9f6c49f5e41144e91e74d99e780993。图像分区推理会出现重复框，候选数不能当成人数。[Tan, Pang & Le, 2020](https://arxiv.org/abs/1911.09070)。

[12] Google MoveNet SinglePose Lightning，TensorFlow.js 格式第 4 版。输入 192×192，仅用身体关节，丢弃前 5 个人脸关键点。[Google 原版](https://www.kaggle.com/models/google/movenet/tfJs/singlepose-lightning/4) | [接口说明](https://github.com/tensorflow/tfjs-models/blob/master/pose-detection/src/movenet/README.md)。Apache 2.0。两份权重分片 SHA-256 分别为 b42c3232bf13b0efc691d3f0693dd3fc74404f709b1deee0a271828af6dbbea2、8253ab965aa3122c08f331777ca395ce9ca19bb9e7cb278b99de1c46dbdeb6dc。用于对检测框及多个旋转视图复核，不能给出医学诊断。

[13] TensorFlow.js 4.22.0 和 tfjs-backend-wasm 4.22.0，[Apache 2.0 原文](https://github.com/tensorflow/tfjs/blob/tfjs-v4.22.0/LICENSE)。本地 tf.min.js 对全局对象与 regeneratorRuntime 的两处动态代码赋值改为 globalThis 静态访问以遵守页面安全策略，已在文件头标注。未更改权重。许可证正文见 vendor/LICENSE。完整文件摘要见 assets.json。上述权重和 [1–4] 均在本地实际加载，初判用 BlazePose，难例再调用其他模型。没有云端识别或开发专用生成模型。



本演示背景与姿态使用 Canvas 绘制，由 Codex 辅助编程。仅在浏览器内计算。无实际影像、客户记录、录屏或人工后台。
