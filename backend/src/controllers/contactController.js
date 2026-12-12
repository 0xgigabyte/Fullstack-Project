const contactService = require('../services/contactService');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');

const listContacts = asyncHandler(async (req, res) => {
  const { contacts, pagination } = await contactService.listContacts(req.query, req.user);
  return sendSuccess(res, {
    statusCode: 200,
    data: contacts,
    meta: { pagination },
  });
});

const createContact = asyncHandler(async (req, res) => {
  const contact = await contactService.createContact(req.body, req.user);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Contact created successfully',
    data: contact,
  });
});

const getContactById = asyncHandler(async (req, res) => {
  const contact = await contactService.getContactById(req.params.id, req.user);
  return sendSuccess(res, {
    statusCode: 200,
    data: contact,
  });
});

const updateContact = asyncHandler(async (req, res) => {
  const contact = await contactService.updateContact(req.params.id, req.body, req.user);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Contact updated successfully',
    data: contact,
  });
});

const archiveContact = asyncHandler(async (req, res) => {
  const result = await contactService.archiveContact(req.params.id);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Contact archived',
    data: result,
  });
});

module.exports = {
  listContacts,
  createContact,
  getContactById,
  updateContact,
  archiveContact,
};
