import clusterService from './complaint.cluster.service.js';

const userIdOf = (req) => req.user.id || req.user._id;

export const findSimilar = async (req, res, next) => {
  try {
    const { title = '', category = '' } = req.query;
    const data = await clusterService.findSimilar(req.tenant.orgId, userIdOf(req), {
      title: String(title).slice(0, 100),
      category: String(category),
    });
    res.success(data, 'Similar complaints retrieved');
  } catch (err) {
    next(err);
  }
};

export const addMeToo = async (req, res, next) => {
  try {
    res.success(await clusterService.addMeToo(req.params.id, req.tenant.orgId, userIdOf(req)), 'Added to this complaint');
  } catch (err) {
    next(err);
  }
};

export const getClusters = async (req, res, next) => {
  try {
    res.success(await clusterService.getClusters(req.tenant.orgId), 'Complaint clusters retrieved');
  } catch (err) {
    next(err);
  }
};
