# 前期调研

2026-12-27 在云端进行。两个网站的公开页面均返回 HTTP 200。六个仓库均通过 Git 浅克隆，按需检出相关源文件，参考资料留在项目外。没有将第三方的界面、题解、资源、实现代码或运行时带入本项目。

| 参考对象与本次审阅版本 | 观察与设计选择 | 许可边界 |
| --- | --- | --- |
| [图码](https://totuma.cn/) | 公开主页展示自定义数据、逐步动画及同步代码。教学工作台保留可编辑输入和逐步定位，在同一事件中更新说明、变量、代码和图形。 | 仅研究公开产品描述 |
| [图码 IDE](https://ide.totuma.cn/) | 公开入口返回动态加载的 IDE 外壳。没有获得服务端实现，也没有假定其使用特定调试协议。自由 Java 只标注真正取自 JDI 的数据。 | 未复用资源 |
| [AlgoBuddy](https://github.com/Felix-au/AlgoBuddy/tree/c657a14ab9fac09ec873384871fd3f0f83d1bd55) | QuickSortSolver 把分区、指针、交换与回溯区分开，使用完整状态支持后退。我们的教学录制器把每一步编码成路径增量并周期性保存检查点，避免每次都保留整棵递归树。 | MIT |
| [JavaWiz](https://github.com/SSW-JKU/javawiz/tree/448623a04db33081755485b229adfada04419b34) | JDIVirtualMachine、EventBuilder 和前端 Trace 分别处理虚拟机事件、栈帧与堆引用、历史状态差分。JDI 位于指令执行前，需在下一次挂起时才能看到赋值结果。对象统一用引用 ID 关联，回看历史时不反向运行 JVM。 | GPL-3.0，独立实现，不引入代码 |
| [algorithm-visualizer](https://github.com/algorithm-visualizer/algorithm-visualizer/tree/18de2edf6b629e843ee4bcedfa2208d22b253f0f) | Player 用 delay 划分命令块并维护行号和游标，Tracer 和 Renderer 分工。AlgoStudio 让同一帧可以含有多种结构，由一个游标原子地切换所有视图。 | MIT |
| [tracers.java](https://github.com/algorithm-visualizer/tracers.java/tree/12fa827899307be9499845ca5c2b337613899953) | Commander 通过标识、方法、参数保存操作，采集时复制参数，并对命令和对象计数。教学状态需要在从算法返回前冻结，避免下一轮原地修改污染前一帧。无需把用户源码或运行记录上传到外部服务。 | 检出版本根目录未见独立 LICENSE，不复制 |
| [LeetCodeAnimation](https://github.com/MisterBooo/LeetCodeAnimation/tree/a02ec09660df4a867fa419229e7056f19a6aa6b4) | 查阅公开索引和 206 题文章。指针变更应拆成保存后继、改边、推进两个游标，学习者可以逐条预测。对每道题使用动态输入和自写解释。 | 根目录未见独立 LICENSE，未复用 GIF、文章和代码 |
| [OmniGraph](https://github.com/Todense/OmniGraph/tree/743bcedc6535e0e6e2ed5358fe0efb8faca5f632) | AlgorithmTask、Graph 和 Painter 分离计算、图模型和重绘。我们用稳定节点 ID、显式有向边和权值表示拓扑，树按层布局，图按环布局。暂停时无绘制定时器。 | MIT |

## 官方题目核对

从[力扣 Hot 100](https://leetcode.cn/studyplan/top-100-liked/) 的公开 JSON 提取 100 个题号及 slug，再与[题库索引](https://leetcode.cn/api/problems/all/)按 frontend_question_id 逐条比对，额外核对 704、912、77、743、28、1094、547、307。标准链接用 https://leetcode.cn/problems/ 加题目 slug 和末尾斜杠生成。索引只用于识别题目，保留中文原创讲解与测试。可用 `node scripts/verify-catalog.mjs` 重新生成，或传递缓存的学习计划 HTML 和题库 JSON 文件路径及 `--check` 校验。桌面程序可离线使用，访问外部题目链接才需要网络。
