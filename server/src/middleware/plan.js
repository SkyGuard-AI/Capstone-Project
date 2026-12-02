const PLAN_RANK = {
  free: 0,
  pro: 1,
  network: 2
};

export function hasPlan(userPlan = 'free', requiredPlan = 'pro') {
  return (PLAN_RANK[userPlan] ?? 0) >= (PLAN_RANK[requiredPlan] ?? 1);
}

/**
 * Middleware enforcing minimum subscription tier ('pro' or 'network').
 */
export function requirePlan(minimumPlan = 'pro') {
  return (req, res, next) => {
    const currentPlan = req.profile?.plan || 'free';
    if (!hasPlan(currentPlan, minimumPlan)) {
      return res.status(403).json({
        error: `This feature requires the ${minimumPlan.toUpperCase()} plan.`,
        code: 'PLAN_UPGRADE_REQUIRED',
        currentPlan,
        requiredPlan: minimumPlan
      });
    }
    return next();
  };
}
