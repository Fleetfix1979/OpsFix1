import { Router, type IRouter } from "express";
import healthRouter from "./health";
import dashboardRouter from "./dashboard";
import companyRouter from "./company";
import memosRouter from "./memos";
import playbooksRouter from "./playbooks";
import rolesRouter from "./roles";
import valuesRouter from "./values";
import goalsRouter from "./goals";
import meetingsRouter from "./meetings";
import projectsRouter from "./projects";
import tasksRouter from "./tasks";
import knowledgeRouter from "./knowledge";
import assistantRouter from "./assistant";

const router: IRouter = Router();

router.use(healthRouter);
router.use(dashboardRouter);
router.use(companyRouter);
router.use(memosRouter);
router.use(playbooksRouter);
router.use(rolesRouter);
router.use(valuesRouter);
router.use(goalsRouter);
router.use(meetingsRouter);
router.use(projectsRouter);
router.use(tasksRouter);
router.use(knowledgeRouter);
router.use(assistantRouter);

export default router;
