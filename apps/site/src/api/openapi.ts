import { HEADLINE_RULES } from '@whatssettled/core';
import { z } from 'zod';
import * as contract from './contract.ts';

// The published description of the API, made from the same schemas that check it.

const answers = z.registry<{ id: string }>();
const NAMES = {
  Status: contract.status,
  Problem: contract.problemAnswer,
  Statement: contract.statementAnswer,
  Claim: contract.claimAnswer,
  ProblemList: contract.problemList,
  DiscrepancyList: contract.discrepancyList,
  ChangeList: contract.changeList,
  SourceList: contract.sourceList,
  FieldList: contract.fieldList,
  ProblemDetails: contract.problemDetails,
  Headline: contract.headline,
  Position: contract.positionOut,
  ProblemItem: contract.problemItem,
  StatementInProblem: contract.statementOut,
  ClaimInProblem: contract.claimOut,
  DiscrepancyItem: contract.discrepancyItem,
  ChangeItem: contract.changeItem,
  SourceItem: contract.sourceItem,
  DomainItem: contract.domainItem,
  FieldItem: contract.fieldItem,
} as const;
for (const [id, schema] of Object.entries(NAMES)) answers.add(schema, { id });

type Name = keyof typeof NAMES;

function parameter(name: string, where: 'query' | 'path', description: string, schema: object) {
  return { name, in: where, required: where === 'path' || name === 'ref', description, schema };
}

const error = (description: string) => ({
  description,
  content: {
    'application/problem+json': { schema: { $ref: '#/components/schemas/ProblemDetails' } },
  },
});

function get(
  operationId: string,
  summary: string,
  name: Name,
  parameters: object[],
  errors: Readonly<Record<string, string>>,
) {
  const responses = Object.entries({ ...errors, 429: 'More than 20 requests in 10 seconds' });
  return {
    get: {
      operationId,
      summary,
      parameters,
      responses: {
        200: {
          description: 'The answer',
          content: { 'application/json': { schema: { $ref: `#/components/schemas/${name}` } } },
        },
        ...Object.fromEntries(responses.map(([status, text]) => [status, error(text)])),
      },
    },
  };
}

const text = { type: 'string' };
const paging = [
  parameter('cursor', 'query', '`next_cursor` of the page before', text),
  parameter(
    'limit',
    'query',
    'The most entries on a page. A page can hold fewer, and `next_cursor` is still set',
    {
      type: 'integer',
      minimum: 1,
      maximum: 200,
      default: 50,
    },
  ),
];
const LIST_ERRORS = {
  400: 'A filter, limit or cursor is not valid',
  409: 'The data changed since the last page. Start again without a cursor',
};
const ID_ERRORS = { 404: 'No such ID was issued', 410: 'It was removed' };

export function openApiDocument(origin: string) {
  const { schemas } = z.toJSONSchema(answers, {
    uri: (id) => `#/components/schemas/${id}`,
  });
  const components = Object.fromEntries(
    Object.entries(schemas).map(([name, { $schema: _, $id: __, ...schema }]) => [name, schema]),
  );
  const id = (letter: string) => [
    parameter('id', 'path', `An ID such as ${letter}7`, {
      type: 'string',
      pattern: `^${letter}[1-9][0-9]*$`,
    }),
  ];
  return {
    openapi: '3.1.0',
    info: {
      title: "What's Settled",
      version: '1.0.0',
      description:
        'Who claims to have settled a problem, who checked it, and where sources disagree. Within v1, fields are added and never removed.',
      license: { name: 'CC BY 4.0', identifier: 'CC-BY-4.0' },
    },
    servers: [{ url: `${origin}/api/v1` }],
    paths: {
      '/status': get(
        'getStatus',
        'The status behind one identifier. Ask this before you start work on a problem',
        'Status',
        [
          parameter(
            'ref',
            'query',
            'Our ID, a Lean name, a source entry such as erdos:124, the address of any of them, or a full name',
            { type: 'string', minLength: 1, maxLength: 500 },
          ),
        ],
        {
          400: 'No usable ref',
          404: 'Not in this index. That is not evidence that the problem is open',
          409: 'The ref can mean several problems, listed in `candidates`',
          410: 'It was removed',
        },
      ),
      '/problems': get(
        'listProblems',
        'Problems, the featured ones first',
        'ProblemList',
        [
          parameter(
            'field',
            'query',
            'A field or subject such as mathematics/number-theory. `/fields` lists them',
            text,
          ),
          parameter('headline', 'query', 'The rule behind the headline of a main statement', {
            type: 'string',
            enum: HEADLINE_RULES,
          }),
          ...paging,
        ],
        LIST_ERRORS,
      ),
      '/problems/{id}': get(
        'getProblem',
        'A problem with its statements, positions and claims',
        'Problem',
        id('P'),
        ID_ERRORS,
      ),
      '/problems/{id}/badge.svg': {
        get: {
          operationId: 'getBadge',
          summary: 'The status of a problem as a small picture, to show on another site',
          parameters: id('P'),
          responses: {
            200: { description: 'The badge', content: { 'image/svg+xml': { schema: text } } },
            404: error(ID_ERRORS[404]),
            410: error(ID_ERRORS[410]),
            429: error('More than 20 requests in 10 seconds'),
          },
        },
      },
      '/statements/{id}': get(
        'getStatement',
        'One exact statement, with who said what about it',
        'Statement',
        id('S'),
        ID_ERRORS,
      ),
      '/claims/{id}': get(
        'getClaim',
        'One claim, with its evidence and every check on record',
        'Claim',
        id('C'),
        ID_ERRORS,
      ),
      '/discrepancies': get(
        'listDiscrepancies',
        'Where sources disagree now, the most important first',
        'DiscrepancyList',
        [
          parameter('type', 'query', 'A kind of disagreement', {
            type: 'string',
            enum: contract.discrepancyType.options,
          }),
          parameter('source', 'query', 'The ID of a source on either side', text),
          ...paging,
        ],
        LIST_ERRORS,
      ),
      '/changes': get(
        'listChanges',
        'Changes of status, the newest first',
        'ChangeList',
        [parameter('since', 'query', 'A date or time such as 2026-12-24', text), ...paging],
        LIST_ERRORS,
      ),
      '/fields': get(
        'listFields',
        'Every domain, field and subject, with what we hold on each and from which sources',
        'FieldList',
        [],
        {},
      ),
      '/sources': get('listSources', 'What we read, when, and its license', 'SourceList', [], {}),
    },
    components: { schemas: components },
  };
}
