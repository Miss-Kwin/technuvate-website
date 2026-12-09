// scripts/services/academy.service.js
// Handles course loading, enrollment, and partner-code verification
// on enroll.html.
// Replaces: initiatePayment() and verifyPartnerCode()
//           in enroll.html

import { apiRequest } from '../api/client.js';
import { ENDPOINTS }  from '../api/endpoints.js';
import { showToast }  from '../utils/toast.js';
import { extractServerMessage } from '../utils/server-message.js';
import {
  getFieldValue,
  disableAllFields,
  enableAllFields,
} from '../utils/field.js';

export async function submitEnrollment(event) {
  if (event && event.type === 'submit') event.preventDefault();

  var btn = event && event.currentTarget
    ? event.currentTarget
    : document.getElementById('payBtn');
  var btnTextSpan = btn ? btn.querySelector('span') : null;

  var fullName = getFieldValue('fullname');
  var email = getFieldValue('email');
  var phone = getFieldValue('phone');
  var gender = getFieldValue('gender');
  var ageRange = getFieldValue('age-range');
  var country = getFieldValue('country');
  var state = getFieldValue('stateInput') || getFieldValue('otherStateInput') || undefined;
  var courseId = getFieldValue('course');
  var partnerCode = getFieldValue('partnerCode') || undefined;

  var pricingTier = window.currentTile.toUpperCase();
  var currency = window.activeCurrency;
  var commitEl = document.getElementById('commitCheck');
  var commitmentConfirmed = commitEl ? commitEl.checked : false;

  if (!commitmentConfirmed) {
    showToast('Please confirm the refund policy before proceeding.', 'error');
    return;
  }
  if (!fullName) {
    showToast('Please enter your full name.', 'error');
    return;
  }
  if (!email || email.indexOf('@') < 0) {
    showToast('Please enter a valid email address.', 'error');
    return;
  }
  if (!phone) {
    showToast('Please enter your phone number.', 'error');
    return;
  }
  if (!country) {
    showToast('Please select your country.', 'error');
    return;
  }
  if (!courseId) {
    showToast('Please select your course.', 'error');
    return;
  }
  if (pricingTier === 'PARTNER' && !partnerCode) {
    showToast('Please enter and verify your partner code.', 'error');
    return;
  }

  if (btnTextSpan) btnTextSpan.textContent = 'Processing...';
  disableAllFields('formContent');

  try {
    var result = await apiRequest(ENDPOINTS.ACADEMY_ENROLL, {
      method: 'POST',
      body: JSON.stringify({
        fullName: fullName,
        email: email,
        phone: phone,
        gender: gender,
        ageRange: ageRange,
        country: country,
        state: state,
        courseId: courseId,
        pricingTier: pricingTier,
        partnerCode: pricingTier === 'PARTNER' ? partnerCode : undefined,
        currency: currency,
        commitmentConfirmed: commitmentConfirmed,
      }),
    });

    if (
      result.ok &&
      result.body.data &&
      (result.body.data.flwLink || result.body.data.isSponsored)
    ) {
      enableAllFields('formContent');
      var formContent = document.getElementById('formContent');
      if (formContent) {
        formContent.querySelectorAll('input, select, textarea').forEach(function (field) {
          if (field.type === 'checkbox' || field.type === 'radio') {
            field.checked = false;
          } else {
            field.value = '';
          }
        });
      }
      if (result.body.data.flwLink) {
        window.location.href = result.body.data.flwLink;
      } else {
        showToast('Your sponsored enrollment is confirmed.', 'success');
        if (btnTextSpan) btnTextSpan.textContent = 'Pay Now and Secure Your Spot';
      }
    } else {
      var errMsg = extractServerMessage(result.body) ||
        'Something went wrong. Please try again.';
      enableAllFields('formContent');
      if (btnTextSpan) btnTextSpan.textContent = 'Pay Now and Secure Your Spot';
      showToast(errMsg, 'error');
    }
  } catch (err) {
    console.error('Academy enroll error:', err);
    enableAllFields('formContent');
    if (btnTextSpan) btnTextSpan.textContent = 'Pay Now and Secure Your Spot';
    showToast(
      'Something went wrong. Please check your connection and try again.',
      'error'
    );
  }
}

export async function verifyPartnerCode(event) {
  if (event && event.type === 'submit') event.preventDefault();

  var resultEl = document.getElementById('codeValid');
  var code = getFieldValue('partnerCode').toUpperCase();
  var courseId = getFieldValue('course');
  window.partnerCodeVerified = false;
  window.partnerCodePrice = { NGN: 0, USD: 0 };
  if (resultEl) resultEl.style.display = 'none';
  var codeInvalid = document.getElementById('codeInvalid');
  if (codeInvalid) codeInvalid.style.display = 'none';
  if (typeof window.updatePartnerCardPrice === 'function') {
    window.updatePartnerCardPrice();
  }
  if (typeof updateSummary === 'function') updateSummary();

  if (!code) {
    if (resultEl) {
      resultEl.textContent = 'Please enter a partner code.';
      resultEl.style.color = '#E53E3E';
      resultEl.style.display = 'block';
    }
    return;
  }

  if (!courseId) {
    if (resultEl) {
      resultEl.textContent = 'Please select a course first.';
      resultEl.style.color = '#E53E3E';
      resultEl.style.display = 'block';
    }
    return;
  }

  try {
    var result = await apiRequest(ENDPOINTS.PARTNER_CODE_VERIFY, {
      method: 'POST',
      body: JSON.stringify({
        partnerCode: code,
        courseId: courseId,
        currency: window.activeCurrency || 'NGN',
      }),
    });

    if (!resultEl) return;
    var serverMsg = extractServerMessage(result.body) ||
      (result.body && result.body.data
        ? result.body.data.message
        : null);

    if (result.ok && result.body.data && result.body.data.valid) {
      resultEl.textContent = serverMsg || 'Partner code verified.';
      resultEl.style.color = '#15803D';
      resultEl.style.display = 'block';
      window.partnerCodeVerified = true;
      window.partnerCodePrice = {
        NGN: Number(result.body.data.priceNgn) || 0,
        USD: Number(result.body.data.priceUsd) || 0,
      };
      if (typeof window.updatePartnerCardPrice === 'function') {
        window.updatePartnerCardPrice();
      }
      if (typeof updateSummary === 'function') updateSummary();
    } else {
      resultEl.textContent = serverMsg || 'Invalid partner code.';
      resultEl.style.color = '#E53E3E';
      resultEl.style.display = 'block';
    }
  } catch (err) {
    if (resultEl) {
      resultEl.textContent = 'Could not verify code. Please try again.';
      resultEl.style.color = '#E53E3E';
      resultEl.style.display = 'block';
    }
  }
}

export async function loadAcademyCourses(preselectedCourseId) {
  var select = document.getElementById('course');
  if (!select) return;

  try {
    var courses = [];
    var page = 1;
    var hasNextPage = true;

    while (hasNextPage) {
      var result = await apiRequest(
        ENDPOINTS.COURSES + '?page=' + page + '&limit=50',
      );
      if (!result.ok || !Array.isArray(result.body.data)) {
        throw new Error('Course list request failed.');
      }
      courses.push(...result.body.data);
      hasNextPage = Boolean(
        result.body.pagination && result.body.pagination.hasNextPage,
      );
      page += 1;
      if (page > 100) break;
    }

    select.innerHTML = '';
    var placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = 'Select your course';
    select.appendChild(placeholder);

    courses.forEach(function (course) {
      var option = document.createElement('option');
      option.value = course.id;
      option.textContent = course.title;
      select.appendChild(option);
    });

    if (courses.length === 0) {
      throw new Error('No published courses are available.');
    }
    if (preselectedCourseId) {
      var hasPreselectedCourse = courses.some(function (course) {
        return course.id === preselectedCourseId;
      });
      if (hasPreselectedCourse) {
        select.value = preselectedCourseId;
      }
    }
    select.dispatchEvent(new Event('change'));
  } catch (error) {
    select.innerHTML = '';
    var failure = document.createElement('option');
    failure.value = '';
    failure.textContent = 'Courses could not be loaded';
    select.appendChild(failure);
    showToast('Courses could not be loaded. Please refresh and try again.', 'error');
    console.error('Academy course loading failed:', error);
  }
}
