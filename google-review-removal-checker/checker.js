'use strict';

(() => {
  const googleHelp = 'https://support.google.com/';
  const ukEnglish = '?hl=en-GB';
  const links = {
    report: [`${googleHelp}business/workflow/9945796${ukEnglish}`, 'Open Google’s Reviews Management Tool'],
    policy: [`${googleHelp}contributionpolicy/answer/7400114${ukEnglish}`, 'Read Google’s Maps review policy'],
    respond: [`${googleHelp}business/answer/3474050${ukEnglish}`, 'See how to reply on Google'],
    extortion: [`${googleHelp}business/answer/16404809${ukEnglish}`, 'Open Google’s extortion reporting instructions'],
    media: [`${googleHelp}business/answer/6130451${ukEnglish}`, 'See how to report a photo or video'],
    publisher: [`${googleHelp}business/answer/10286840${ukEnglish}`, 'Read Google’s third-party review guidance'],
    listing: [`${googleHelp}business/answer/12756178${ukEnglish}`, 'See Google’s duplicate and ownership guidance'],
    eligibilityGuide: ['/guides/fake-google-reviews/', 'Read our removal eligibility guide'],
    appealGuide: ['/guides/google-review-removal-appeal/', 'Read our review appeal guide'],
    directory: ['/guides/', 'Explore the Google review guide directory']
  };

  const cases = new Map(Object.entries({
    fake: {
      title: 'Look for evidence of a fake review',
      summary: 'Google expects reviews to describe a real experience. An unfamiliar name alone is too little to tell what happened.',
      evidence: [
        'Save a direct link and a screenshot that shows the review and its date.',
        'Record anything you can verify about the mismatch, such as an impossible date or a service you never offered.'
      ],
      next: 'If the evidence points to a fabricated experience, select the affected Business Profile and report that review.',
      guide: links.eligibilityGuide
    },
    wrong: {
      title: 'Check whether the review describes a different business',
      summary: 'A review about a different branch, service or business may raise a relevance issue. Look for a specific detail that places the experience elsewhere.',
      evidence: [
        'Save the review link and the line that names a different address, service or provider.',
        'Save each affected listing URL or a public record that shows the difference between the businesses.'
      ],
      next: 'If you can show the review applies to another business or location, report it from the Business Profile where it appears.',
      guide: ['/blog/physiotherapy-review-wrong-clinic/', 'See an example of a review for the wrong location']
    },
    burst: {
      title: 'Document the pattern across reviews',
      summary: 'Repeated wording or a sudden burst can help you spot a pattern. Compare the posts before concluding they are connected.',
      evidence: [
        'Collect a direct link for each affected review and list the times and locations in order.',
        'Highlight distinctive wording repeated across posts and save any evidence that connects the accounts or reviews.'
      ],
      next: 'Report the reviews that have evidence of manipulation and keep the timeline for each review. If someone made a demand tied to removing the posts, use the extortion route instead.',
      guide: ['/blog/duplicate-google-reviews-two-accounts/', 'Read our duplicate review guide']
    },
    incentive: {
      title: 'Check for payment or rewards tied to reviews',
      summary: 'Google’s fake engagement policy covers reviews that were paid for or exchanged for an incentive.',
      evidence: [
        'Save the offer and its date, including any condition about leaving a review or changing its rating.',
        'Link the offer to the specific posts you can identify. Keep private customer details out of screenshots you share publicly.'
      ],
      next: 'Report the reviews you can link to the incentive and describe that connection using the records you have.',
      guide: links.eligibilityGuide
    },
    conflict: {
      title: 'Document the possible conflict of interest',
      summary: 'Google’s policy can apply to reviews based on current or former employment, competitor relationships or other conflicts.',
      evidence: [
        'Save the direct review link and the wording that relates to the possible conflict.',
        'Keep dated evidence that connects the reviewer to the relationship. Treat a matching name as a lead to verify.'
      ],
      next: 'Report the review if the evidence supports the conflict. Focus on the relationship and how it relates to the post.',
      guide: ['/blog/former-employee-google-review/', 'Read our former employee review guide']
    },
    privacy: {
      title: 'Identify the personal information in the review',
      summary: 'Google’s personal information policy can apply to exposed private contact details, medical information and similar material.',
      evidence: [
        'Save the direct review link and a private screenshot showing where the information appears.',
        'Note the kind of information disclosed and who it concerns. Keep the original private and redact copies used for internal discussion.'
      ],
      next: 'Report the review and identify the exact place in the post where the private information appears. If the issue is a photo or video on the listing, use the media reporting option.',
      guide: ['/blog/google-review-staff-private-phone/', 'Read our private information review guide']
    },
    harassment: {
      title: 'Identify the threat or targeted harassment',
      summary: 'Look for the wording that targets someone or encourages harassment. Save enough surrounding context to make the meaning clear.',
      evidence: [
        'Keep the review link, a dated screenshot and the exact passage you intend to report.',
        'If the conduct spans several posts, record the related links and who or what is being targeted.'
      ],
      next: 'Report the review and identify the specific threat or targeted conduct. Use the separately listed extortion option for demands tied to removing reviews.',
      guide: links.eligibilityGuide
    },
    offensive: {
      title: 'Identify the specific abusive language',
      summary: 'Google has rules for hate speech, offensive content and certain uses of profanity. Context helps distinguish targeted abuse from criticism.',
      evidence: [
        'Save the review link and a screenshot of the relevant words with their surrounding context.',
        'Record who or what the words are aimed at and which part of Google’s policy fits.'
      ],
      next: 'Choose the reporting reason that matches the strongest documented policy concern and flag the specific review.',
      guide: links.eligibilityGuide
    },
    extortion: {
      title: 'Use Google’s dedicated extortion route',
      summary: 'Use this route if someone directly demanded money, goods or favours in exchange for removing Google reviews.',
      evidence: [
        'Keep screenshots of the demand with the sender’s details, the date and the time visible.',
        'Save a direct link to each affected review and note when the reviews and the demand first appeared.'
      ],
      next: 'Use Google’s extortion instructions promptly. Google advises against engaging with the sender or paying the demand.',
      route: 'extortion',
      guide: ['/blog/google-review-extortion-evidence/', 'Read our extortion evidence guide'],
      stageNote: 'Use this separate merchant route for the demand even if a standard review report is already open or was declined.'
    },
    spam: {
      title: 'Check the post for spam or unrelated content',
      summary: 'A promotional link, repeated advert or commentary unrelated to the place may raise a Maps content issue. Check how the material appears in the review.',
      evidence: [
        'Save the review link and the words, offer or link that appears unrelated to the experience.',
        'If the same promotion appears on other listings, record those review links. Avoid opening suspicious links.'
      ],
      next: 'Report the review under the policy reason that best fits the documented promotion or unrelated material.',
      guide: ['/blog/promotional-spam-google-reviews-across-businesses/', 'Read our promotional spam review guide']
    },
    media: {
      title: 'Report the specific photo or video',
      summary: 'Google has a separate reporting route for photos and videos uploaded to a Business Profile.',
      evidence: [
        'Save the listing link and record which image or video appears in its Photos section.',
        'Note the policy concern and when you saw the media. Keep any image containing private information out of public replies.'
      ],
      next: 'Open the photo or video itself and report the problem there. If review text also raises a policy issue, check it separately.',
      route: 'media',
      guide: ['/blog/aesthetics-clinic-review-photos/', 'See our review photo evidence example'],
      stageNote: 'Track a report about an image or video through the media route. A review appeal does not replace it.'
    },
    publisher: {
      title: 'Contact the original review website',
      summary: 'Google may show reviews from travel sites or other publishers on a Business Profile. Identify the source before choosing a reporting route.',
      evidence: [
        'Save the Google listing URL and the link to the review or listing on the original website.',
        'Record the publisher name and check whether the source is showing the correct business.'
      ],
      next: 'For a review from another website, a UK business should start with the publisher. Use Google’s guidance if a third-party review for a different business is linked to your profile.',
      route: 'publisher',
      guide: ['/blog/hotel-third-party-google-review/', 'Read our third-party review example'],
      stageNote: 'A report on a Google-authored review and a request to an outside publisher are separate. Keep each reference with its original source.'
    },
    listing: {
      title: 'Check the affected Business Profile first',
      summary: 'Unfamiliar reviews after a merge or takeover may point to a profile or ownership issue. Establish what changed before reporting individual reviews.',
      evidence: [
        'Save the current and previous Maps URLs and note when the listing or ownership changed.',
        'Keep screenshots of the current profile and any records showing that the locations or businesses were distinct.'
      ],
      next: 'Follow Google’s profile guidance for the actual listing change. If two distinct, eligible businesses were merged, use the duplicate-status support route.',
      route: 'listing',
      guide: ['/blog/google-business-profile-merge-unfamiliar-reviews/', 'Read our profile merge guide'],
      stageNote: 'Keep the review report reference, if you have one. Resolve the listing issue through Business Profile support.'
    },
    rating: {
      title: 'Look for evidence beyond the star rating',
      summary: 'A one-star rating can reflect a real experience even without a comment. An independent pattern or detail may help identify a policy issue.',
      evidence: [
        'Save the rating link, date and screenshot of the listing where it appears.',
        'Check for a verifiable pattern, a known conflict or a demand tied to the rating. A low score alone gives little to investigate.'
      ],
      next: 'Compare any evidence with Google’s policy before reporting. If you find a specific issue, choose that concern for more detailed guidance.',
      route: 'policy',
      guide: ['/blog/one-star-google-rating-no-text/', 'Read our star-only rating guide'],
      stageNote: 'Check any existing report in the Reviews Management Tool. Before using an eligible appeal, look for specific evidence that a policy applies.'
    },
    genuine: {
      title: 'Respond to the customer’s concern',
      summary: 'Google can keep a genuine review live even if a business disagrees with it. A calm reply and a private follow-up are often more useful.',
      evidence: [
        'Record the issue you can investigate and agree who on the team should follow it up.',
        'Draft a short reply that acknowledges the concern and offers a private contact route. Keep account, patient and customer details out of the reply.'
      ],
      next: 'Use your verified Business Profile to reply if appropriate. Recheck the review if you identify a separate policy issue.',
      route: 'respond',
      guide: ['/blog/private-gp-google-review-reply/', 'See an example of replying without sharing private details'],
      stageNote: 'Review your notes before escalating. A policy appeal needs more than disagreement with a customer’s account.'
    },
    unsure: {
      title: 'Start with the review and the facts you can check',
      summary: 'Look at what the reviewer actually wrote and where the post appears. One clear policy concern is easier to assess than several guesses.',
      evidence: [
        'Save a direct review link and a dated screenshot. Note the relevant branch and whether the post came from Google or another website.',
        'Write down one verifiable detail that seems wrong, private, abusive or unrelated to the business.'
      ],
      next: 'Compare what you find with Google’s policy. If a more specific concern fits, select it above to get a focused checklist.',
      route: 'policy',
      guide: links.directory,
      stageNote: 'Open Google’s Reviews Management Tool for the exact report status. Keep a copy of your previous submission before deciding whether to escalate.'
    }
  }));

  const stages = new Map(Object.entries({
    new: {
      note: 'When you report it, sign in with the Google account connected to the affected Business Profile.'
    },
    pending: {
      note: 'Save the evidence and keep it available in case Google needs more information.',
      next: 'Open the Reviews Management Tool and check the status of the existing report. Wait for the decision before considering an appeal.',
      guide: ['/blog/pending-google-review-report/', 'Read our pending report guide']
    },
    declined: {
      note: 'Keep a copy of the original report and explain what evidence Google may have missed.',
      next: 'Check whether Google offers a one-time appeal for that review. If it does, use your strongest relevant evidence for that policy concern.',
      guide: links.appealGuide
    },
    appealed: {
      note: 'Keep a copy of the appeal, including the profile, review link and evidence you submitted.',
      next: 'Check the account email for Google’s decision on the appeal. Keep any follow-up tied to the same case.',
      guide: links.appealGuide
    },
    closed: {
      note: 'Save Google’s final email with your notes. The ordinary review route offers one appeal.',
      next: 'Read the final decision for the exact review. If it remains live, check whether there is a separate issue, such as a new edit, an image or an extortion demand, before choosing a route.',
      guide: ['/blog/google-review-appeal-finished/', 'Read our guide to a completed appeal']
    }
  }));

  const byId = id => document.getElementById(id);
  const form = byId('checker-form');
  const fields = byId('checker-fields');
  const concern = byId('checker-concern');
  const stage = byId('checker-stage');
  const result = byId('checker-result');
  const title = byId('checker-result-title');
  const summary = byId('checker-result-summary');
  const evidence = byId('checker-result-evidence');
  const stageNote = byId('checker-result-stage');
  const next = byId('checker-result-next');
  const link = byId('checker-result-link');
  const assessment = byId('checker-result-assessment');
  const guide = byId('checker-result-guide');
  const reset = byId('checker-reset');
  if (![form, fields, concern, stage, result, title, summary, evidence, stageNote, next, link, assessment, guide, reset].every(Boolean)) return;

  const shortcuts = Array.from(form.querySelectorAll('button[data-checker-choice]'));

  function updateSelection() {
    result.hidden = true;
    for (const button of shortcuts) {
      button.setAttribute('aria-pressed', String(button.dataset.checkerChoice === concern.value));
    }
  }

  function setLink(anchor, [url, label]) {
    anchor.href = url;
    anchor.textContent = label;
    anchor.hidden = false;
  }

  for (const button of shortcuts) {
    button.addEventListener('click', () => {
      concern.value = button.dataset.checkerChoice;
      updateSelection();
      concern.focus();
    });
  }
  concern.addEventListener('change', updateSelection);
  stage.addEventListener('change', updateSelection);

  form.addEventListener('submit', event => {
    event.preventDefault();
    const selected = cases.get(concern.value);
    if (!selected) {
      concern.focus();
      return;
    }

    const selectedStage = stages.get(stage.value);
    const reviewStage = selected.route ? undefined : selectedStage;
    const note = selectedStage && (selected.stageNote || selectedStage.note);

    title.textContent = selected.title;
    summary.textContent = selected.summary;
    evidence.replaceChildren(...selected.evidence.map(item => {
      const li = document.createElement('li');
      li.textContent = item;
      return li;
    }));
    stageNote.textContent = note || '';
    stageNote.hidden = !note;
    next.textContent = reviewStage?.next || selected.next;
    setLink(link, links[selected.route || 'report']);
    assessment.hidden = Boolean(selected.route) || !['', 'new', 'declined'].includes(stage.value);
    setLink(guide, reviewStage?.guide || selected.guide);
    result.hidden = false;
    title.focus({ preventScroll: true });
    result.scrollIntoView({ block: 'start' });
  });

  reset.addEventListener('click', () => {
    form.reset();
    updateSelection();
    concern.focus();
  });

  fields.disabled = false;
  updateSelection();
})();
