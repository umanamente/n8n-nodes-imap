import { ImapFlow, MessageStructureObject } from "imapflow";
import { Readable } from "stream";
import { IExecuteFunctions } from "n8n-workflow";

export interface EmailPartInfo {
  partId: string;
  filename?: string;
  type: string;
  encoding?: string;
  size?: number;
  disposition?: string;
  parameters?: [string, string];
}


// get the part info from a body structure object (don't recurse)
function getEmailPartInfoFromBodystructureNode(context: IExecuteFunctions, bodyStructure: MessageStructureObject): EmailPartInfo {
  let partInfo: EmailPartInfo = {
    // if there is no partId, it is the only part, so use "TEXT" as partId
    partId: bodyStructure.part || 'TEXT',
    type: bodyStructure.type,
    encoding: bodyStructure.encoding,
    size: bodyStructure.size,
    disposition: bodyStructure.disposition,
    filename: bodyStructure.dispositionParameters?.filename,
  };

  return partInfo;
}

// get the parts info from the body structure
export function getEmailPartsInfoRecursive(context: IExecuteFunctions, bodyStructure: MessageStructureObject): EmailPartInfo[] {
  var partsInfo: EmailPartInfo[] = [];

  // process the current node
  partsInfo.push(getEmailPartInfoFromBodystructureNode(context, bodyStructure));

  // check for child nodes
  if (bodyStructure.childNodes) {
    for (const childNode of bodyStructure.childNodes) {
      // recurse into child nodes
      partsInfo = partsInfo.concat(getEmailPartsInfoRecursive(context, childNode));
    }
  }
  return partsInfo;
}

export interface EmailAttachmentInfo {
  partId: string;
  filename?: string;
  type: string;
  encoding?: string;
  size?: number;
}

export interface EmailBodyParts {
  /** Part ID of the plain text body, if the email has one. */
  textPartId: string | null;
  /** Part ID of the HTML body, if the email has one. */
  htmlPartId: string | null;
  attachments: EmailAttachmentInfo[];
}

/** Finds the text body, the HTML body and the attachments in the structure of an email. */
export function findEmailBodyParts(context: IExecuteFunctions, bodyStructure: MessageStructureObject): EmailBodyParts {
  const bodyParts: EmailBodyParts = {
    textPartId: null,
    htmlPartId: null,
    attachments: [],
  };

  for (const partInfo of getEmailPartsInfoRecursive(context, bodyStructure)) {
    if (partInfo.disposition === 'attachment') {
      // this is an attachment
      bodyParts.attachments.push({
        partId: partInfo.partId,
        filename: partInfo.filename,
        type: partInfo.type,
        encoding: partInfo.encoding,
        size: partInfo.size,
      });
    } else {
      // if there is only one part, to sometimes it has no partId
      // in that case, ImapFlow uses "TEXT" as partId to download the only part
      if (partInfo.type === 'text/plain') {
        bodyParts.textPartId = partInfo.partId;
      }
      if (partInfo.type === 'text/html') {
        bodyParts.htmlPartId = partInfo.partId;
      }
    }
  }

  return bodyParts;
}

export function streamToString(stream: Readable): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: any[] = [];
    stream.on('data', (chunk) => {
      chunks.push(chunk);
    });
    stream.on('end', () => {
      resolve(Buffer.concat(chunks).toString('utf8'));
    });
    stream.on('error', reject);
  });
}

/**
 * Downloads one body part of an email as text.
 *
 * @param maxBytes stop after this many bytes, to keep memory use bounded for very large parts
 * @returns the text, or null when the server did not return the part
 */
export async function downloadPartAsText(client: ImapFlow, uid: number, partId: string, maxBytes?: number): Promise<string | null> {
  const part = await client.download(uid.toString(), partId, {
    uid: true,
    ...(maxBytes ? { maxBytes } : {}),
  });
  if (!part.content) {
    return null;
  }
  return await streamToString(part.content);
}
